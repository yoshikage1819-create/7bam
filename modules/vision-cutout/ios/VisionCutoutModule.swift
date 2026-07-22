import CoreGraphics
import CoreImage
import ExpoModulesCore
import Foundation
import ImageIO
import Vision

public final class VisionCutoutModule: Module {
  private struct ActiveJob {
    let fixtureId: String
    let jobId: String
    let request: VNRequest
    let startedAt: Date
    let startedUptime: TimeInterval
    let token: UUID
  }

  private struct OutputEntry {
    let token: UUID
    let url: URL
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
    if #available(iOS 17.0, *) {
      return [
        "ios17OrLater": true,
        "nativeModuleAvailable": true,
        "platform": "ios",
        "supported": true,
        "visionApiAvailable": true,
      ]
    }
    return [
      "ios17OrLater": false,
      "nativeModuleAvailable": true,
      "platform": "ios",
      "supported": false,
      "unsupportedReason": "ios-version-below-17",
      "visionApiAvailable": false,
    ]
    #else
    return [
      "ios17OrLater": false,
      "nativeModuleAvailable": true,
      "platform": "unsupported",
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
        errorCode: "invalid-fixture-id"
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

    guard let inputImage = makeSyntheticFixture(fixtureId: fixtureId) else {
      finishWithoutOutput(job: job)
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "fixture-render-failed"
      )
    }

    let handler = VNImageRequestHandler(cgImage: inputImage)
    do {
      try handler.perform([request])
      guard isCurrent(job: job) else {
        return cancelledResult(job: job)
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
          inputWidth: inputImage.width,
          inputHeight: inputImage.height,
          errorCode: "no-foreground-instances"
        )
      }

      let maskedBuffer = try observation.generateMaskedImage(
        ofInstances: observation.allInstances,
        from: handler,
        croppedToInstancesExtent: true
      )
      guard isCurrent(job: job) else {
        return cancelledResult(job: job)
      }
      let outputImage = CIImage(cvPixelBuffer: maskedBuffer)
      let outputExtent = outputImage.extent.integral
      guard outputExtent.width.isFinite, outputExtent.height.isFinite,
            outputExtent.width > 0, outputExtent.height > 0,
            let renderedImage = CIContext().createCGImage(outputImage, from: outputExtent),
            hasAlpha(renderedImage) else {
        finishWithoutOutput(job: job)
        return result(
          jobId: jobId,
          fixtureId: fixtureId,
          status: "failed",
          supported: true,
          startedAt: startedAt,
          startedUptime: startedUptime,
          inputWidth: inputImage.width,
          inputHeight: inputImage.height,
          errorCode: "invalid-output-metadata"
        )
      }

      let outputData = NSMutableData()
      guard let destination = CGImageDestinationCreateWithData(
        outputData,
        "public.png" as CFString,
        1,
        nil
      ) else {
        finishWithoutOutput(job: job)
        return failedOutputResult(job: job, inputImage: inputImage, errorCode: "png-destination-failed")
      }
      CGImageDestinationAddImage(destination, renderedImage, nil)
      guard CGImageDestinationFinalize(destination), outputData.length > 0 else {
        finishWithoutOutput(job: job)
        return failedOutputResult(job: job, inputImage: inputImage, errorCode: "png-encode-failed")
      }
      guard let outputURL = makeOutputURL(job: job) else {
        finishWithoutOutput(job: job)
        return failedOutputResult(job: job, inputImage: inputImage, errorCode: "output-path-failed")
      }

      do {
        try outputData.write(to: outputURL, options: .atomic)
      } catch {
        if !removeFileIfPresent(outputURL) {
          retainOutputForCleanup(job: job, url: outputURL)
        }
        finishWithoutOutput(job: job)
        return failedOutputResult(job: job, inputImage: inputImage, errorCode: "output-write-failed")
      }
      guard registerOutput(job: job, url: outputURL) else {
        if !removeFileIfPresent(outputURL) {
          retainOutputForCleanup(job: job, url: outputURL)
        }
        return cancelledResult(job: job)
      }

      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "succeeded",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        inputWidth: inputImage.width,
        inputHeight: inputImage.height,
        outputWidth: renderedImage.width,
        outputHeight: renderedImage.height,
        outputBytes: outputData.length,
        mime: "image/png",
        alpha: true,
        outputLocalUri: outputURL.absoluteString
      )
    } catch {
      if !isCurrent(job: job) {
        return cancelledResult(job: job)
      }
      finishWithoutOutput(job: job)
      return result(
        jobId: jobId,
        fixtureId: fixtureId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        inputWidth: inputImage.width,
        inputHeight: inputImage.height,
        errorCode: "vision-request-failed"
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
    var output: OutputEntry?

    stateLock.lock()
    if let job = activeJob, job.jobId == jobId {
      request = job.request
      fixtureId = job.fixtureId
      cancelledTokens.insert(job.token)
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
    return result(
      jobId: jobId,
      fixtureId: fixtureId,
      status: cancellationStatus,
      supported: true,
      startedAt: now,
      startedUptime: uptime,
      errorCode: cleanupFailed ? "temp-cleanup-failed" : request == nil ? "no-active-job" : "cancel-requested"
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
    }
    output = outputsByJobId[jobId]
    stateLock.unlock()

    request?.cancel()
    if let output {
      guard removeFileIfPresent(output.url) else {
        return result(
          jobId: jobId,
          status: "failed",
          supported: true,
          startedAt: now,
          startedUptime: uptime,
          errorCode: "temp-cleanup-failed"
        )
      }
      forgetOutput(jobId: jobId, token: output.token)
    }
    return result(
      jobId: jobId,
      status: request == nil ? "cleaned" : "cancelling",
      supported: true,
      startedAt: now,
      startedUptime: uptime,
      errorCode: request == nil ? nil : "cancel-requested"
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
    cancelledTokens.remove(job.token)
    stateLock.unlock()
  }

  private func registerOutput(job: ActiveJob, url: URL) -> Bool {
    stateLock.lock()
    defer { stateLock.unlock() }
    guard activeJob?.token == job.token, !cancelledTokens.contains(job.token) else {
      cancelledTokens.remove(job.token)
      return false
    }
    activeJob = nil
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

  private func cancelledResult(job: ActiveJob) -> [String: Any] {
    finishWithoutOutput(job: job)
    return result(
      jobId: job.jobId,
      fixtureId: job.fixtureId,
      status: "cancelled",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      errorCode: "cancelled"
    )
  }

  private func failedOutputResult(
    job: ActiveJob,
    inputImage: CGImage,
    errorCode: String
  ) -> [String: Any] {
    result(
      jobId: job.jobId,
      fixtureId: job.fixtureId,
      status: "failed",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      inputWidth: inputImage.width,
      inputHeight: inputImage.height,
      errorCode: errorCode
    )
  }

  private func makeOutputURL(job: ActiveJob) -> URL? {
    let directory = FileManager.default.temporaryDirectory
      .appendingPathComponent("vision-cutout-prototype", isDirectory: true)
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
    return url.deletingLastPathComponent().standardizedFileURL == directory.standardizedFileURL
      ? url
      : nil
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
    let directory = FileManager.default.temporaryDirectory
      .appendingPathComponent("vision-cutout-prototype", isDirectory: true)
      .standardizedFileURL
    guard url.deletingLastPathComponent().standardizedFileURL == directory else { return false }
    guard FileManager.default.fileExists(atPath: url.path) else { return true }
    do {
      try FileManager.default.removeItem(at: url)
      return true
    } catch {
      return false
    }
  }

  private func makeSyntheticFixture(fixtureId: String) -> CGImage? {
    let width = 512
    let height = 512
    guard let context = CGContext(
      data: nil,
      width: width,
      height: height,
      bitsPerComponent: 8,
      bytesPerRow: width * 4,
      space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return nil }

    context.setFillColor(CGColor(red: 0.93, green: 0.91, blue: 0.86, alpha: 1))
    context.fill(CGRect(x: 0, y: 0, width: width, height: height))
    switch fixtureId {
    case "foreground-shape":
      context.setFillColor(CGColor(red: 0.18, green: 0.35, blue: 0.51, alpha: 1))
      context.fillEllipse(in: CGRect(x: 116, y: 80, width: 280, height: 352))
    case "multiple-shapes":
      context.setFillColor(CGColor(red: 0.22, green: 0.39, blue: 0.52, alpha: 1))
      context.fillEllipse(in: CGRect(x: 44, y: 116, width: 210, height: 280))
      context.setFillColor(CGColor(red: 0.47, green: 0.28, blue: 0.38, alpha: 1))
      context.fill(CGRect(x: 278, y: 142, width: 176, height: 246))
    case "low-contrast":
      context.setFillColor(CGColor(red: 0.84, green: 0.82, blue: 0.78, alpha: 1))
      context.fillEllipse(in: CGRect(x: 112, y: 96, width: 288, height: 320))
    case "no-subject":
      break
    default:
      return nil
    }
    return context.makeImage()
  }

  private func hasAlpha(_ image: CGImage) -> Bool {
    switch image.alphaInfo {
    case .first, .last, .premultipliedFirst, .premultipliedLast:
      return true
    default:
      return false
    }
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
    unsupportedReason: String? = nil
  ) -> [String: Any] {
    let finishedAt = Date()
    let duration = max(0, (ProcessInfo.processInfo.systemUptime - startedUptime) * 1_000)
    var value: [String: Any] = [
      "durationMs": duration.isFinite ? duration : 0,
      "finishedAt": iso8601(finishedAt),
      "jobId": jobId,
      "startedAt": iso8601(startedAt),
      "status": status,
      "supported": supported,
    ]
    if let fixtureId { value["fixtureId"] = fixtureId }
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
    return value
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
  ]
}
