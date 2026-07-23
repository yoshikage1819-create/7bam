import CoreGraphics
import CoreImage
import Darwin
import ExpoModulesCore
import Foundation
import ImageIO
import UIKit
import Vision

private struct ProcessFootprintMeasurement {
  let afterBytes: UInt64?
  let beforeBytes: UInt64?
  let maxSampledBytes: UInt64?
  let sampleCount: Int
  let samplingIntervalMs: Int
}

private func currentProcessFootprintBytes() -> UInt64? {
  var info = task_vm_info_data_t()
  var count = mach_msg_type_number_t(
    MemoryLayout<task_vm_info_data_t>.stride / MemoryLayout<integer_t>.stride
  )
  let status = withUnsafeMutablePointer(to: &info) { infoPointer in
    infoPointer.withMemoryRebound(to: integer_t.self, capacity: Int(count)) { reboundPointer in
      task_info(
        mach_task_self_,
        task_flavor_t(TASK_VM_INFO),
        reboundPointer,
        &count
      )
    }
  }
  guard status == KERN_SUCCESS else { return nil }
  return info.phys_footprint
}

private final class ProcessFootprintProbe: @unchecked Sendable {
  private let intervalMs: Int
  private let lock = NSLock()
  private let samplingQueue = DispatchQueue(
    label: "app.7bam.vision-cutout.prototype.memory-sampling",
    qos: .utility
  )
  private var maximumBytes: UInt64?
  private var sampleCount = 0
  private var timer: DispatchSourceTimer?
  let beforeBytes: UInt64?

  init(intervalMs: Int = 50) {
    self.intervalMs = intervalMs
    beforeBytes = currentProcessFootprintBytes()
    record(beforeBytes)
  }

  func start() {
    let source = DispatchSource.makeTimerSource(queue: samplingQueue)
    source.schedule(
      deadline: .now() + .milliseconds(intervalMs),
      repeating: .milliseconds(intervalMs)
    )
    source.setEventHandler { [weak self] in
      self?.record(currentProcessFootprintBytes())
    }
    lock.lock()
    timer = source
    lock.unlock()
    source.resume()
  }

  func finish() -> ProcessFootprintMeasurement {
    lock.lock()
    let activeTimer = timer
    timer = nil
    lock.unlock()
    activeTimer?.cancel()
    samplingQueue.sync {}

    let afterBytes = currentProcessFootprintBytes()
    record(afterBytes)
    lock.lock()
    let maximumBytes = maximumBytes
    let sampleCount = sampleCount
    lock.unlock()
    return ProcessFootprintMeasurement(
      afterBytes: afterBytes,
      beforeBytes: beforeBytes,
      maxSampledBytes: maximumBytes,
      sampleCount: sampleCount,
      samplingIntervalMs: intervalMs
    )
  }

  private func record(_ bytes: UInt64?) {
    guard let bytes else { return }
    lock.lock()
    maximumBytes = max(maximumBytes ?? bytes, bytes)
    sampleCount += 1
    lock.unlock()
  }
}

public final class VisionCutoutModule: Module {
  private struct ActiveJob {
    let fixtureId: String
    let jobId: String
    let request: VNRequest
    let startedAt: Date
    let startedUptime: TimeInterval
    let token: UUID
  }

  private struct AlphaStatistics {
    let channelPresent: Bool
    let maxAlpha: Int
    let minAlpha: Int
    let nonTransparentPixelCount: Int
    let pixelCount: Int
    let transparentPixelCount: Int

    var hasTrueTransparency: Bool {
      channelPresent && transparentPixelCount > 0 && minAlpha < 255 && nonTransparentPixelCount > 0
    }
  }

  private struct CancellationMark {
    let requestedAt: Date
    let requestedUptime: TimeInterval
  }

  private struct OutputEntry {
    let token: UUID
    let url: URL
  }

  private struct SyntheticFixture {
    let colorSpaceName: String
    let dynamicRange: String
    let image: CGImage
    let orientation: CGImagePropertyOrientation
    let orientationName: String
  }

  private struct TempDiagnostics {
    let bytes: Int
    let entryCount: Int
    let jobOutputExists: Bool
    let residueCount: Int
  }

  private let processingQueue = DispatchQueue(
    label: "app.7bam.vision-cutout.prototype.processing",
    qos: .userInitiated,
    attributes: .concurrent
  )
  private let controlQueue = DispatchQueue(
    label: "app.7bam.vision-cutout.prototype.control",
    qos: .userInitiated
  )
  private let stateLock = NSLock()
  private var activeJob: ActiveJob?
  private var cancellationMarks: [UUID: CancellationMark] = [:]
  private var cancelledTokens = Set<UUID>()
  private var outputsByJobId: [String: OutputEntry] = [:]

  public func definition() -> ModuleDefinition {
    Name("VisionCutout")

    AsyncFunction("getCapability") { () -> [String: Any] in
      self.capability()
    }

    AsyncFunction("startSyntheticCutout") {
      (fixtureId: String, jobId: String) -> [String: Any] in
      self.startSyntheticCutout(fixtureId: fixtureId, jobId: jobId)
    }.runOnQueue(processingQueue)

    AsyncFunction("cancel") { (jobId: String) -> [String: Any] in
      self.cancel(jobId: jobId)
    }.runOnQueue(controlQueue)

    AsyncFunction("cleanup") { (jobId: String) -> [String: Any] in
      self.cleanup(jobId: jobId)
    }.runOnQueue(controlQueue)

    OnDestroy {
      self.cancelAndCleanupAll()
    }
  }

  private func capability() -> [String: Any] {
    #if os(iOS)
    var value: [String: Any]
    if #available(iOS 17.0, *) {
      value = [
        "ios17OrLater": true,
        "nativeModuleAvailable": true,
        "platform": "ios",
        "supported": true,
        "visionApiAvailable": true,
      ]
    } else {
      value = [
        "ios17OrLater": false,
        "nativeModuleAvailable": true,
        "platform": "ios",
        "supported": false,
        "unsupportedReason": "ios-version-below-17",
        "visionApiAvailable": false,
      ]
    }
    addDeviceMetadata(to: &value)
    return value
    #else
    return [
      "ios17OrLater": false,
      "nativeModuleAvailable": true,
      "platform": "unsupported",
      "realFixtureAvailability": "not-provided",
      "supported": false,
      "unsupportedReason": "not-ios",
      "visionApiAvailable": false,
    ]
    #endif
  }

  private func startSyntheticCutout(fixtureId: String, jobId: String) -> [String: Any] {
    let startedAt = Date()
    let startedUptime = ProcessInfo.processInfo.systemUptime

    #if os(iOS)
    guard #available(iOS 17.0, *) else {
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "unsupported",
        supported: false,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "ios-version-below-17",
        unsupportedReason: "ios-version-below-17"
      )
    }
    guard isSafeJobId(jobId) else {
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "invalid-job-id"
      )
    }
    guard allowedFixtureIds.contains(fixtureId) else {
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "invalid-fixture-id",
        tempDiagnostics: tempDiagnostics(jobId: jobId)
      )
    }

    let request = VNGenerateForegroundInstanceMaskRequest()
    let token = UUID()
    let job = ActiveJob(
      fixtureId: fixtureId,
      jobId: jobId,
      request: request,
      startedAt: startedAt,
      startedUptime: startedUptime,
      token: token
    )
    guard begin(job: job) else {
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "job-already-active"
      )
    }

    let footprintProbe = ProcessFootprintProbe()
    footprintProbe.start()
    var phaseDurations: [String: Double] = [:]

    let fixtureRenderStarted = ProcessInfo.processInfo.systemUptime
    guard let fixture = makeSyntheticFixture(fixtureId: fixtureId) else {
      phaseDurations["fixtureRenderMs"] = elapsedMilliseconds(since: fixtureRenderStarted)
      finishWithoutOutput(job: job)
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "fixture-render-failed",
        memory: footprintProbe.finish(),
        phaseDurations: phaseDurations,
        tempDiagnostics: tempDiagnostics(jobId: jobId)
      )
    }
    phaseDurations["fixtureRenderMs"] = elapsedMilliseconds(since: fixtureRenderStarted)

    let handler = VNImageRequestHandler(
      cgImage: fixture.image,
      orientation: fixture.orientation,
      options: [:]
    )
    let visionStarted = ProcessInfo.processInfo.systemUptime
    do {
      try handler.perform([request])
      phaseDurations["visionRequestMs"] = elapsedMilliseconds(since: visionStarted)
      guard isCurrent(job: job) else {
        return cancelledResult(
          job: job,
          fixture: fixture,
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations
        )
      }
      guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
        finishWithoutOutput(job: job)
        return result(
          jobId: jobId,
          fixtureId: fixtureId,
          status: "no-subject",
          supported: true,
          startedAt: startedAt,
          startedUptime: startedUptime,
          inputWidth: fixture.image.width,
          inputHeight: fixture.image.height,
          errorCode: "no-foreground-instances",
          fixture: fixture,
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations,
          tempDiagnostics: tempDiagnostics(jobId: jobId)
        )
      }

      let maskStarted = ProcessInfo.processInfo.systemUptime
      let maskedBuffer = try observation.generateMaskedImage(
        ofInstances: observation.allInstances,
        from: handler,
        croppedToInstancesExtent: true
      )
      phaseDurations["maskedImageGenerationMs"] = elapsedMilliseconds(since: maskStarted)
      guard isCurrent(job: job) else {
        return cancelledResult(
          job: job,
          fixture: fixture,
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations
        )
      }

      let outputRenderStarted = ProcessInfo.processInfo.systemUptime
      let outputImage = CIImage(cvPixelBuffer: maskedBuffer)
      let outputExtent = outputImage.extent.integral
      guard outputExtent.width.isFinite, outputExtent.height.isFinite,
            outputExtent.width > 0, outputExtent.height > 0,
            let renderedImage = CIContext().createCGImage(outputImage, from: outputExtent) else {
        phaseDurations["outputRenderMs"] = elapsedMilliseconds(since: outputRenderStarted)
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "invalid-output-metadata",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations
        )
      }
      phaseDurations["outputRenderMs"] = elapsedMilliseconds(since: outputRenderStarted)

      let alphaStarted = ProcessInfo.processInfo.systemUptime
      guard let alphaStatistics = inspectAlphaPixels(renderedImage) else {
        phaseDurations["alphaInspectionMs"] = elapsedMilliseconds(since: alphaStarted)
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "alpha-inspection-failed",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations
        )
      }
      phaseDurations["alphaInspectionMs"] = elapsedMilliseconds(since: alphaStarted)
      guard alphaStatistics.hasTrueTransparency else {
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "true-alpha-not-found",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations,
          alphaStatistics: alphaStatistics
        )
      }

      let pngStarted = ProcessInfo.processInfo.systemUptime
      let outputData = NSMutableData()
      guard let destination = CGImageDestinationCreateWithData(
        outputData,
        "public.png" as CFString,
        1,
        nil
      ) else {
        phaseDurations["pngEncodingMs"] = elapsedMilliseconds(since: pngStarted)
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "png-destination-failed",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations,
          alphaStatistics: alphaStatistics
        )
      }
      CGImageDestinationAddImage(destination, renderedImage, nil)
      guard CGImageDestinationFinalize(destination), outputData.length > 0 else {
        phaseDurations["pngEncodingMs"] = elapsedMilliseconds(since: pngStarted)
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "png-encode-failed",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations,
          alphaStatistics: alphaStatistics
        )
      }
      phaseDurations["pngEncodingMs"] = elapsedMilliseconds(since: pngStarted)

      guard let outputURL = makeOutputURL(job: job) else {
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "output-path-failed",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations,
          alphaStatistics: alphaStatistics
        )
      }

      let writeStarted = ProcessInfo.processInfo.systemUptime
      do {
        try outputData.write(to: outputURL, options: .atomic)
      } catch {
        phaseDurations["tempFileWriteMs"] = elapsedMilliseconds(since: writeStarted)
        if !removeFileIfPresent(outputURL) {
          retainOutputForCleanup(job: job, url: outputURL)
        }
        finishWithoutOutput(job: job)
        return failedOutputResult(
          job: job,
          fixture: fixture,
          errorCode: "output-write-failed",
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations,
          alphaStatistics: alphaStatistics
        )
      }
      phaseDurations["tempFileWriteMs"] = elapsedMilliseconds(since: writeStarted)
      guard registerOutput(job: job, url: outputURL) else {
        if !removeFileIfPresent(outputURL) {
          retainOutputForCleanup(job: job, url: outputURL)
        }
        return cancelledResult(
          job: job,
          fixture: fixture,
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations
        )
      }

      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "succeeded",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        inputWidth: fixture.image.width,
        inputHeight: fixture.image.height,
        outputWidth: renderedImage.width,
        outputHeight: renderedImage.height,
        outputBytes: outputData.length,
        mime: "image/png",
        alpha: true,
        outputLocalUri: outputURL.absoluteString,
        alphaStatistics: alphaStatistics,
        fixture: fixture,
        memory: footprintProbe.finish(),
        phaseDurations: phaseDurations,
        tempDiagnostics: tempDiagnostics(jobId: jobId)
      )
    } catch {
      if phaseDurations["visionRequestMs"] == nil {
        phaseDurations["visionRequestMs"] = elapsedMilliseconds(since: visionStarted)
      }
      if !isCurrent(job: job) {
        return cancelledResult(
          job: job,
          fixture: fixture,
          memory: footprintProbe.finish(),
          phaseDurations: phaseDurations
        )
      }
      finishWithoutOutput(job: job)
      let nativeError = sanitizedNativeError(error)
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        inputWidth: fixture.image.width,
        inputHeight: fixture.image.height,
        errorCode: "vision-request-failed",
        fixture: fixture,
        memory: footprintProbe.finish(),
        phaseDurations: phaseDurations,
        tempDiagnostics: tempDiagnostics(jobId: jobId),
        visionErrorCode: nativeError.code,
        visionErrorDomain: nativeError.domain
      )
    }
    #else
    return result(
      jobId: jobId,
      fixtureId: fixtureId,
      status: "unsupported",
      supported: false,
      startedAt: startedAt,
      startedUptime: startedUptime,
      errorCode: "not-ios",
      unsupportedReason: "not-ios"
    )
    #endif
  }

  private func cancel(jobId: String) -> [String: Any] {
    let now = Date()
    let uptime = ProcessInfo.processInfo.systemUptime
    var request: VNRequest?
    var fixtureId: String?
    var mark: CancellationMark?
    var output: OutputEntry?

    stateLock.lock()
    if let job = activeJob, job.jobId == jobId {
      request = job.request
      fixtureId = job.fixtureId
      cancelledTokens.insert(job.token)
      mark = cancellationMarks[job.token] ?? CancellationMark(
        requestedAt: now,
        requestedUptime: uptime
      )
      cancellationMarks[job.token] = mark
    }
    output = outputsByJobId[jobId]
    stateLock.unlock()

    request?.cancel()
    var cleanupFailed = false
    if let output {
      if removeFileIfPresent(output.url) {
        forgetOutput(jobId: jobId, token: output.token)
      } else {
        cleanupFailed = true
      }
    }
    let cancellationStatus: String
    if request != nil {
      cancellationStatus = "cancelling"
    } else if cleanupFailed {
      cancellationStatus = "failed"
    } else {
      cancellationStatus = "cancelled"
    }
    let diagnostics = tempDiagnostics(jobId: jobId)
    return result(
      jobId: jobId,
      fixtureId: fixtureId,
      status: cancellationStatus,
      supported: true,
      startedAt: now,
      startedUptime: uptime,
      errorCode: cleanupFailed ? "temp-cleanup-failed" : request == nil ? "no-active-job" : "cancel-requested",
      cancellationMark: mark,
      cleanupOutputAbsent: !diagnostics.jobOutputExists,
      tempDiagnostics: diagnostics
    )
  }

  private func cleanup(jobId: String) -> [String: Any] {
    let now = Date()
    let uptime = ProcessInfo.processInfo.systemUptime
    var request: VNRequest?
    var output: OutputEntry?

    stateLock.lock()
    if let job = activeJob, job.jobId == jobId {
      request = job.request
      cancelledTokens.insert(job.token)
      if cancellationMarks[job.token] == nil {
        cancellationMarks[job.token] = CancellationMark(
          requestedAt: now,
          requestedUptime: uptime
        )
      }
    }
    output = outputsByJobId[jobId]
    stateLock.unlock()

    request?.cancel()
    if let output {
      guard removeFileIfPresent(output.url) else {
        let diagnostics = tempDiagnostics(jobId: jobId)
        return result(
          jobId: jobId,
          status: "failed",
          supported: true,
          startedAt: now,
          startedUptime: uptime,
          errorCode: "temp-cleanup-failed",
          cleanupOutputAbsent: false,
          tempDiagnostics: diagnostics
        )
      }
      forgetOutput(jobId: jobId, token: output.token)
    }
    let diagnostics = tempDiagnostics(jobId: jobId)
    let outputAbsent = !diagnostics.jobOutputExists
    return result(
      jobId: jobId,
      status: request == nil && outputAbsent ? "cleaned" : request == nil ? "failed" : "cancelling",
      supported: true,
      startedAt: now,
      startedUptime: uptime,
      errorCode: request != nil ? "cancel-requested" : outputAbsent ? nil : "temp-cleanup-failed",
      cleanupOutputAbsent: outputAbsent,
      tempDiagnostics: diagnostics
    )
  }

  private func begin(job: ActiveJob) -> Bool {
    stateLock.lock()
    defer { stateLock.unlock() }
    guard activeJob == nil, outputsByJobId[job.jobId] == nil else { return false }
    activeJob = job
    return true
  }

  private func isCurrent(job: ActiveJob) -> Bool {
    stateLock.lock()
    defer { stateLock.unlock() }
    return activeJob?.token == job.token && !cancelledTokens.contains(job.token)
  }

  private func finishWithoutOutput(job: ActiveJob) {
    stateLock.lock()
    if activeJob?.token == job.token {
      activeJob = nil
    }
    cancellationMarks.removeValue(forKey: job.token)
    cancelledTokens.remove(job.token)
    stateLock.unlock()
  }

  private func registerOutput(job: ActiveJob, url: URL) -> Bool {
    stateLock.lock()
    defer { stateLock.unlock() }
    guard activeJob?.token == job.token, !cancelledTokens.contains(job.token) else {
      return false
    }
    activeJob = nil
    cancellationMarks.removeValue(forKey: job.token)
    outputsByJobId[job.jobId] = OutputEntry(token: job.token, url: url)
    return true
  }

  private func cancelAndCleanupAll() {
    var request: VNRequest?
    var outputURLs: [URL] = []
    stateLock.lock()
    if let job = activeJob {
      request = job.request
      cancelledTokens.insert(job.token)
      cancellationMarks[job.token] = CancellationMark(
        requestedAt: Date(),
        requestedUptime: ProcessInfo.processInfo.systemUptime
      )
      activeJob = nil
    }
    for output in outputsByJobId.values {
      outputURLs.append(output.url)
    }
    outputsByJobId.removeAll()
    stateLock.unlock()

    request?.cancel()
    for outputURL in outputURLs {
      _ = removeFileIfPresent(outputURL)
    }
  }

  private func cancelledResult(
    job: ActiveJob,
    fixture: SyntheticFixture,
    memory: ProcessFootprintMeasurement,
    phaseDurations: [String: Double]
  ) -> [String: Any] {
    let mark = cancellationMark(for: job)
    let finishedAt = Date()
    finishWithoutOutput(job: job)
    let diagnostics = tempDiagnostics(jobId: job.jobId)
    return result(
      jobId: job.jobId,
      fixtureId: job.fixtureId,
      status: "cancelled",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      inputWidth: fixture.image.width,
      inputHeight: fixture.image.height,
      errorCode: "cancelled",
      fixture: fixture,
      memory: memory,
      phaseDurations: phaseDurations,
      cancellationMark: mark,
      cancellationFinishedAt: finishedAt,
      cleanupOutputAbsent: !diagnostics.jobOutputExists,
      tempDiagnostics: diagnostics,
      finishedAt: finishedAt
    )
  }

  private func cancellationMark(for job: ActiveJob) -> CancellationMark? {
    stateLock.lock()
    let mark = cancellationMarks[job.token]
    stateLock.unlock()
    return mark
  }

  private func failedOutputResult(
    job: ActiveJob,
    fixture: SyntheticFixture,
    errorCode: String,
    memory: ProcessFootprintMeasurement,
    phaseDurations: [String: Double],
    alphaStatistics: AlphaStatistics? = nil
  ) -> [String: Any] {
    result(
      jobId: job.jobId,
      fixtureId: job.fixtureId,
      status: "failed",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      inputWidth: fixture.image.width,
      inputHeight: fixture.image.height,
      errorCode: errorCode,
      alphaStatistics: alphaStatistics,
      fixture: fixture,
      memory: memory,
      phaseDurations: phaseDurations,
      tempDiagnostics: tempDiagnostics(jobId: job.jobId)
    )
  }

  private var prototypeTempDirectory: URL {
    FileManager.default.temporaryDirectory
      .appendingPathComponent("vision-cutout-prototype", isDirectory: true)
      .standardizedFileURL
  }

  private func makeOutputURL(job: ActiveJob) -> URL? {
    let directory = prototypeTempDirectory
    do {
      try FileManager.default.createDirectory(
        at: directory,
        withIntermediateDirectories: true,
        attributes: nil
      )
    } catch {
      return nil
    }
    let filename = "\(job.jobId)-\(job.token.uuidString.lowercased()).png"
    let url = directory.appendingPathComponent(filename, isDirectory: false)
    return url.deletingLastPathComponent().standardizedFileURL == directory ? url : nil
  }

  private func retainOutputForCleanup(job: ActiveJob, url: URL) {
    stateLock.lock()
    outputsByJobId[job.jobId] = OutputEntry(token: job.token, url: url)
    stateLock.unlock()
  }

  private func forgetOutput(jobId: String, token: UUID) {
    stateLock.lock()
    if outputsByJobId[jobId]?.token == token {
      outputsByJobId.removeValue(forKey: jobId)
    }
    stateLock.unlock()
  }

  private func removeFileIfPresent(_ url: URL) -> Bool {
    let directory = prototypeTempDirectory
    guard url.deletingLastPathComponent().standardizedFileURL == directory else { return false }
    guard FileManager.default.fileExists(atPath: url.path) else { return true }
    do {
      try FileManager.default.removeItem(at: url)
      return true
    } catch {
      return false
    }
  }

  private func tempDiagnostics(jobId: String) -> TempDiagnostics {
    let directory = prototypeTempDirectory
    let entries = (try? FileManager.default.contentsOfDirectory(
      at: directory,
      includingPropertiesForKeys: [.fileSizeKey, .isRegularFileKey],
      options: [.skipsHiddenFiles]
    )) ?? []
    let regularFiles = entries.filter { url in
      (try? url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true
    }
    let bytes = regularFiles.reduce(0) { total, url in
      total + ((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
    }
    stateLock.lock()
    let knownPaths = Set(outputsByJobId.values.map { $0.url.standardizedFileURL.path })
    stateLock.unlock()
    let jobPrefix = "\(jobId)-"
    return TempDiagnostics(
      bytes: bytes,
      entryCount: regularFiles.count,
      jobOutputExists: regularFiles.contains { $0.lastPathComponent.hasPrefix(jobPrefix) },
      residueCount: regularFiles.filter { !knownPaths.contains($0.standardizedFileURL.path) }.count
    )
  }

  private func makeSyntheticFixture(fixtureId: String) -> SyntheticFixture? {
    let width: Int
    let height: Int
    let colorSpace: CGColorSpace
    let bitsPerComponent: Int
    let bytesPerPixel: Int
    let bitmapInfo: UInt32
    let colorSpaceName: String
    let dynamicRange: String
    let orientation: CGImagePropertyOrientation
    let orientationName: String

    switch fixtureId {
    case "high-workload":
      width = 3_072
      height = 3_072
      colorSpace = CGColorSpaceCreateDeviceRGB()
      bitsPerComponent = 8
      bytesPerPixel = 4
      bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue
      colorSpaceName = "device-rgb"
      dynamicRange = "standard"
      orientation = .up
      orientationName = "up"
    case "orientation-right":
      width = 1_024
      height = 640
      colorSpace = CGColorSpaceCreateDeviceRGB()
      bitsPerComponent = 8
      bytesPerPixel = 4
      bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue
      colorSpaceName = "device-rgb"
      dynamicRange = "standard"
      orientation = .right
      orientationName = "right"
    case "p3-hdr-shape":
      guard let extendedP3 = CGColorSpace(name: CGColorSpace.extendedLinearDisplayP3) else {
        return nil
      }
      width = 1_024
      height = 1_024
      colorSpace = extendedP3
      bitsPerComponent = 16
      bytesPerPixel = 8
      bitmapInfo = CGBitmapInfo.byteOrder16Little.rawValue |
        CGBitmapInfo.floatComponents.rawValue |
        CGImageAlphaInfo.premultipliedLast.rawValue
      colorSpaceName = "extended-linear-display-p3"
      dynamicRange = "extended"
      orientation = .up
      orientationName = "up"
    default:
      width = 512
      height = 512
      colorSpace = CGColorSpaceCreateDeviceRGB()
      bitsPerComponent = 8
      bytesPerPixel = 4
      bitmapInfo = CGImageAlphaInfo.premultipliedLast.rawValue
      colorSpaceName = "device-rgb"
      dynamicRange = "standard"
      orientation = .up
      orientationName = "up"
    }

    guard let context = CGContext(
      data: nil,
      width: width,
      height: height,
      bitsPerComponent: bitsPerComponent,
      bytesPerRow: width * bytesPerPixel,
      space: colorSpace,
      bitmapInfo: bitmapInfo
    ) else { return nil }

    setFillColor(context, colorSpace: colorSpace, components: [0.93, 0.91, 0.86, 1])
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    switch fixtureId {
    case "foreground-shape", "orientation-right", "p3-hdr-shape":
      let red: CGFloat = fixtureId == "p3-hdr-shape" ? 1.2 : 0.18
      setFillColor(context, colorSpace: colorSpace, components: [red, 0.35, 0.51, 1])
      context.fillEllipse(in: CGRect(
        x: CGFloat(width) * 0.225,
        y: CGFloat(height) * 0.16,
        width: CGFloat(width) * 0.55,
        height: CGFloat(height) * 0.69
      ))
    case "multiple-shapes", "high-workload":
      setFillColor(context, colorSpace: colorSpace, components: [0.22, 0.39, 0.52, 1])
      context.fillEllipse(in: CGRect(
        x: CGFloat(width) * 0.08,
        y: CGFloat(height) * 0.22,
        width: CGFloat(width) * 0.42,
        height: CGFloat(height) * 0.55
      ))
      setFillColor(context, colorSpace: colorSpace, components: [0.47, 0.28, 0.38, 1])
      context.fill(CGRect(
        x: CGFloat(width) * 0.54,
        y: CGFloat(height) * 0.27,
        width: CGFloat(width) * 0.34,
        height: CGFloat(height) * 0.48
      ))
      if fixtureId == "high-workload" {
        for index in 0..<24 {
          let fraction = CGFloat(index) / 24
          setFillColor(
            context,
            colorSpace: colorSpace,
            components: [0.15 + fraction * 0.45, 0.25, 0.55 - fraction * 0.25, 1]
          )
          context.fillEllipse(in: CGRect(
            x: CGFloat(width) * (0.08 + CGFloat(index % 6) * 0.145),
            y: CGFloat(height) * (0.08 + CGFloat(index / 6) * 0.215),
            width: CGFloat(width) * 0.12,
            height: CGFloat(height) * 0.18
          ))
        }
      }
    case "low-contrast":
      setFillColor(context, colorSpace: colorSpace, components: [0.84, 0.82, 0.78, 1])
      context.fillEllipse(in: CGRect(x: 112, y: 96, width: 288, height: 320))
    case "no-subject":
      break
    default:
      return nil
    }
    guard let image = context.makeImage() else { return nil }
    return SyntheticFixture(
      colorSpaceName: colorSpaceName,
      dynamicRange: dynamicRange,
      image: image,
      orientation: orientation,
      orientationName: orientationName
    )
  }

  private func setFillColor(
    _ context: CGContext,
    colorSpace: CGColorSpace,
    components: [CGFloat]
  ) {
    if let color = CGColor(colorSpace: colorSpace, components: components) {
      context.setFillColor(color)
    }
  }

  private func inspectAlphaPixels(_ image: CGImage) -> AlphaStatistics? {
    let channelPresent: Bool
    switch image.alphaInfo {
    case .first, .last, .premultipliedFirst, .premultipliedLast:
      channelPresent = true
    default:
      channelPresent = false
    }
    guard channelPresent, image.width > 0, image.height > 0 else { return nil }
    let pixelCount = image.width * image.height
    var rgba = [UInt8](repeating: 0, count: pixelCount * 4)
    let rendered = rgba.withUnsafeMutableBytes { buffer -> Bool in
      guard let baseAddress = buffer.baseAddress,
            let context = CGContext(
              data: baseAddress,
              width: image.width,
              height: image.height,
              bitsPerComponent: 8,
              bytesPerRow: image.width * 4,
              space: CGColorSpaceCreateDeviceRGB(),
              bitmapInfo: CGBitmapInfo.byteOrder32Big.rawValue |
                CGImageAlphaInfo.premultipliedLast.rawValue
            ) else { return false }
      context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
      return true
    }
    guard rendered else { return nil }

    var minAlpha = 255
    var maxAlpha = 0
    var transparentPixelCount = 0
    var nonTransparentPixelCount = 0
    for index in stride(from: 3, to: rgba.count, by: 4) {
      let alpha = Int(rgba[index])
      minAlpha = min(minAlpha, alpha)
      maxAlpha = max(maxAlpha, alpha)
      if alpha < 255 {
        transparentPixelCount += 1
      }
      if alpha > 0 {
        nonTransparentPixelCount += 1
      }
    }
    return AlphaStatistics(
      channelPresent: channelPresent,
      maxAlpha: maxAlpha,
      minAlpha: minAlpha,
      nonTransparentPixelCount: nonTransparentPixelCount,
      pixelCount: pixelCount,
      transparentPixelCount: transparentPixelCount
    )
  }

  private func result(
    jobId: String,
    fixtureId: String? = nil,
    status: String,
    supported: Bool,
    startedAt: Date,
    startedUptime: TimeInterval,
    inputWidth: Int? = nil,
    inputHeight: Int? = nil,
    outputWidth: Int? = nil,
    outputHeight: Int? = nil,
    outputBytes: Int? = nil,
    mime: String? = nil,
    alpha: Bool? = nil,
    outputLocalUri: String? = nil,
    errorCode: String? = nil,
    unsupportedReason: String? = nil,
    alphaStatistics: AlphaStatistics? = nil,
    fixture: SyntheticFixture? = nil,
    memory: ProcessFootprintMeasurement? = nil,
    phaseDurations: [String: Double]? = nil,
    cancellationMark: CancellationMark? = nil,
    cancellationFinishedAt: Date? = nil,
    cleanupOutputAbsent: Bool? = nil,
    tempDiagnostics: TempDiagnostics? = nil,
    visionErrorCode: Int? = nil,
    visionErrorDomain: String? = nil,
    finishedAt suppliedFinishedAt: Date? = nil
  ) -> [String: Any] {
    let finishedAt = suppliedFinishedAt ?? Date()
    let duration = max(0, (ProcessInfo.processInfo.systemUptime - startedUptime) * 1_000)
    var value: [String: Any] = [
      "durationMs": duration.isFinite ? duration : 0,
      "finishedAt": iso8601(finishedAt),
      "jobId": jobId,
      "realFixtureAvailability": "not-provided",
      "startedAt": iso8601(startedAt),
      "status": status,
      "supported": supported,
    ]
    if let fixtureId {
      value["fixtureId"] = fixtureId
      value["fixtureSource"] = "synthetic"
    }
    if let inputWidth { value["inputWidth"] = inputWidth }
    if let inputHeight { value["inputHeight"] = inputHeight }
    if let outputWidth { value["outputWidth"] = outputWidth }
    if let outputHeight { value["outputHeight"] = outputHeight }
    if let outputBytes { value["outputBytes"] = outputBytes }
    if let mime { value["mime"] = mime }
    if let alpha { value["alpha"] = alpha }
    if let outputLocalUri { value["outputLocalUri"] = outputLocalUri }
    if let errorCode { value["errorCode"] = errorCode }
    if let unsupportedReason { value["unsupportedReason"] = unsupportedReason }
    if let alphaStatistics {
      value["alphaChannelPresent"] = alphaStatistics.channelPresent
      value["alphaMax"] = alphaStatistics.maxAlpha
      value["alphaMin"] = alphaStatistics.minAlpha
      value["alphaPixelCount"] = alphaStatistics.pixelCount
      value["nonTransparentPixelCount"] = alphaStatistics.nonTransparentPixelCount
      value["transparentPixelCount"] = alphaStatistics.transparentPixelCount
    }
    if let fixture {
      value["fixtureColorSpace"] = fixture.colorSpaceName
      value["fixtureDynamicRange"] = fixture.dynamicRange
      value["fixtureOrientation"] = fixture.orientationName
    }
    if let memory {
      value["memorySampleCount"] = memory.sampleCount
      value["memorySamplingIntervalMs"] = memory.samplingIntervalMs
      if let before = memory.beforeBytes { value["processFootprintBeforeBytes"] = before }
      if let after = memory.afterBytes { value["processFootprintAfterBytes"] = after }
      if let maximum = memory.maxSampledBytes { value["processFootprintMaxSampledBytes"] = maximum }
    }
    if let phaseDurations { value["phaseDurations"] = phaseDurations }
    if let cancellationMark {
      value["cancellationRequestedAt"] = iso8601(cancellationMark.requestedAt)
      if let cancellationFinishedAt {
        value["cancellationFinishedAt"] = iso8601(cancellationFinishedAt)
        value["cancellationLatencyMs"] = max(
          0,
          (ProcessInfo.processInfo.systemUptime - cancellationMark.requestedUptime) * 1_000
        )
      }
    }
    if let cleanupOutputAbsent { value["cleanupOutputAbsent"] = cleanupOutputAbsent }
    if let tempDiagnostics {
      value["jobOutputExists"] = tempDiagnostics.jobOutputExists
      value["prototypeTempBytes"] = tempDiagnostics.bytes
      value["prototypeTempEntryCount"] = tempDiagnostics.entryCount
      value["prototypeTempResidueCount"] = tempDiagnostics.residueCount
    }
    if let visionErrorCode { value["visionErrorCode"] = visionErrorCode }
    if let visionErrorDomain { value["visionErrorDomain"] = visionErrorDomain }
    addDeviceMetadata(to: &value)
    return value
  }

  private func addDeviceMetadata(to value: inout [String: Any]) {
    #if os(iOS)
    let device = UIDevice.current
    device.isBatteryMonitoringEnabled = true
    value["batteryMetadataOnly"] = true
    if device.batteryLevel >= 0 {
      value["batteryLevelFraction"] = Double(device.batteryLevel)
    }
    switch device.batteryState {
    case .unplugged: value["batteryState"] = "unplugged"
    case .charging: value["batteryState"] = "charging"
    case .full: value["batteryState"] = "full"
    default: value["batteryState"] = "unknown"
    }
    value["hardwareModelIdentifier"] = hardwareModelIdentifier()
    value["iosSystemVersion"] = device.systemVersion
    value["realFixtureAvailability"] = "not-provided"
    value["thermalState"] = thermalStateName(ProcessInfo.processInfo.thermalState)
    #endif
  }

  private func hardwareModelIdentifier() -> String {
    var systemInfo = utsname()
    _ = uname(&systemInfo)
    let capacity = MemoryLayout.size(ofValue: systemInfo.machine)
    return withUnsafePointer(to: &systemInfo.machine) { pointer in
      pointer.withMemoryRebound(to: CChar.self, capacity: capacity) {
        String(cString: $0)
      }
    }
  }

  private func thermalStateName(_ state: ProcessInfo.ThermalState) -> String {
    switch state {
    case .nominal: return "nominal"
    case .fair: return "fair"
    case .serious: return "serious"
    case .critical: return "critical"
    @unknown default: return "unknown"
    }
  }

  private func sanitizedNativeError(_ error: Error) -> (domain: String, code: Int) {
    let nativeError = error as NSError
    let safeDomain = nativeError.domain.range(
      of: "^[A-Za-z0-9._-]{1,80}$",
      options: .regularExpression
    ) != nil ? nativeError.domain : "redacted-error-domain"
    return (safeDomain, nativeError.code)
  }

  private func elapsedMilliseconds(since start: TimeInterval) -> Double {
    max(0, (ProcessInfo.processInfo.systemUptime - start) * 1_000)
  }

  private func iso8601(_ date: Date) -> String {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter.string(from: date)
  }

  private func isSafeJobId(_ value: String) -> Bool {
    guard value.count >= 18, value.count <= 81 else { return false }
    return value.range(
      of: "^prototype-cutout-[a-z0-9-]+$",
      options: .regularExpression
    ) != nil
  }

  private let allowedFixtureIds: Set<String> = [
    "foreground-shape",
    "multiple-shapes",
    "low-contrast",
    "no-subject",
    "high-workload",
    "orientation-right",
    "p3-hdr-shape",
  ]
}
