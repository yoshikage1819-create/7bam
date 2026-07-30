import AVFoundation
import CoreGraphics
import CoreMedia
import CoreVideo
import Darwin
import ExpoModulesCore
import Foundation
import ImageIO
import UIKit
import UniformTypeIdentifiers

private final class VideoMeasurementRequestRecord: Record {
  @Field var durationMs: Double = 0
  @Field var fixtureRootUrl: String = ""
  @Field var fixtureUrl: String = ""
  @Field var jobId: String = ""
  @Field var thumbnailTimeMs: Double = 0
  @Field var trimStartMs: Double = 0
}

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
    label: "app.7bam.video-measurement.memory-sampling",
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

private final class MeasurementJob: @unchecked Sendable {
  struct CancellationMark {
    let requestedAt: Date
    let requestedUptime: TimeInterval
  }

  let completion = DispatchGroup()
  let jobId: String
  let startedAt: Date
  let startedUptime: TimeInterval
  let token = UUID()

  private let lock = NSLock()
  private var cancellationMark: CancellationMark?
  private var completed = false
  private var exportSession: AVAssetExportSession?

  init(jobId: String, startedAt: Date, startedUptime: TimeInterval) {
    self.jobId = jobId
    self.startedAt = startedAt
    self.startedUptime = startedUptime
    completion.enter()
  }

  func install(exportSession: AVAssetExportSession) -> Bool {
    lock.lock()
    defer { lock.unlock() }
    guard cancellationMark == nil else { return false }
    self.exportSession = exportSession
    return true
  }

  @discardableResult
  func requestCancellation(at date: Date, uptime: TimeInterval) -> CancellationMark {
    lock.lock()
    let mark = cancellationMark ?? CancellationMark(
      requestedAt: date,
      requestedUptime: uptime
    )
    cancellationMark = mark
    let session = exportSession
    lock.unlock()
    session?.cancelExport()
    return mark
  }

  func currentCancellationMark() -> CancellationMark? {
    lock.lock()
    defer { lock.unlock() }
    return cancellationMark
  }

  func isCancelled() -> Bool {
    currentCancellationMark() != nil
  }

  func finish() {
    lock.lock()
    guard !completed else {
      lock.unlock()
      return
    }
    completed = true
    exportSession = nil
    lock.unlock()
    completion.leave()
  }
}

private struct CleanupSnapshot {
  let allAbsent: Bool
  let capturedAt: Date
  let clipExists: Bool
  let jobDirectoryExists: Bool
  let partialFileExists: Bool
  let residueBytes: Int
  let residueCount: Int
  let thumbnailExists: Bool
}

private struct PreparedExport {
  let displaySourceSize: CGSize
  let exportSession: AVAssetExportSession
  let sourceAudioPresent: Bool
}

private struct ClipInspection {
  let evidence: [String: Any]
  let profileConforms: Bool
}

private struct ThumbnailInspection {
  let evidence: [String: Any]
  let profileConforms: Bool
}

public final class VideoMeasurementModule: Module {
  private let processingQueue = DispatchQueue(
    label: "app.7bam.video-measurement.processing",
    qos: .userInitiated
  )
  private let controlQueue = DispatchQueue(
    label: "app.7bam.video-measurement.control",
    qos: .userInitiated,
    attributes: .concurrent
  )
  private let stateLock = NSLock()
  private var activeJob: MeasurementJob?

  public func definition() -> ModuleDefinition {
    Name("VideoMeasurement")

    AsyncFunction("startMeasurement") {
      (request: VideoMeasurementRequestRecord) -> [String: Any] in
      self.startMeasurement(request)
    }.runOnQueue(processingQueue)

    AsyncFunction("cancel") { (jobId: String) -> [String: Any] in
      self.cancel(jobId: jobId)
    }.runOnQueue(controlQueue)

    AsyncFunction("discard") { (jobId: String) -> [String: Any] in
      self.discard(jobId: jobId)
    }.runOnQueue(controlQueue)

    AsyncFunction("cleanup") { (jobId: String) -> [String: Any] in
      self.cleanup(jobId: jobId)
    }.runOnQueue(controlQueue)

    OnDestroy {
      self.cancelAndCleanupActiveJob()
    }
  }

  private func startMeasurement(
    _ request: VideoMeasurementRequestRecord
  ) -> [String: Any] {
    let startedAt = Date()
    let startedUptime = ProcessInfo.processInfo.systemUptime
    var phaseTimings = emptyPhaseTimings()
    let probe = ProcessFootprintProbe()
    probe.start()

    guard isSafeJobId(request.jobId) else {
      let cleanup = emptyCleanupSnapshot()
      return terminalResult(
        jobId: request.jobId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "invalid-job-id",
        cleanup: cleanup,
        phaseTimings: phaseTimings,
        memory: probe.finish()
      )
    }

    let job = MeasurementJob(
      jobId: request.jobId,
      startedAt: startedAt,
      startedUptime: startedUptime
    )
    guard begin(job: job) else {
      let cleanupStarted = ProcessInfo.processInfo.systemUptime
      cleanupJobDirectory(jobId: request.jobId)
      phaseTimings["cleanupMs"] = elapsedMilliseconds(since: cleanupStarted)
      return terminalResult(
        jobId: request.jobId,
        status: "failed",
        supported: true,
        startedAt: startedAt,
        startedUptime: startedUptime,
        errorCode: "job-already-active",
        cleanup: cleanupSnapshot(jobId: request.jobId),
        phaseTimings: phaseTimings,
        memory: probe.finish()
      )
    }
    defer {
      finish(job: job)
    }

    let prepareStarted = ProcessInfo.processInfo.systemUptime
    guard let privateFixtureURL = validatedPrivateFixtureURL(
      fixtureUrl: request.fixtureUrl,
      rootUrl: request.fixtureRootUrl
    ) else {
      phaseTimings["prepareMs"] = elapsedMilliseconds(since: prepareStarted)
      return failedAndCleanedResult(
        job: job,
        errorCode: "fixture-outside-private-root",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    guard request.trimStartMs.isFinite, request.trimStartMs >= 0,
          request.durationMs.isFinite,
          request.durationMs >= 1_000,
          request.durationMs <= 5_000,
          request.thumbnailTimeMs.isFinite,
          request.thumbnailTimeMs >= 0,
          request.thumbnailTimeMs < request.durationMs else {
      phaseTimings["prepareMs"] = elapsedMilliseconds(since: prepareStarted)
      return failedAndCleanedResult(
        job: job,
        errorCode: "invalid-measurement-range",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    guard prepareJobDirectory(jobId: request.jobId) else {
      phaseTimings["prepareMs"] = elapsedMilliseconds(since: prepareStarted)
      return failedAndCleanedResult(
        job: job,
        errorCode: "temp-directory-unavailable",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }

    let asset = AVURLAsset(
      url: privateFixtureURL,
      options: [AVURLAssetPreferPreciseDurationAndTimingKey: true]
    )
    guard let prepared = prepareExport(
      asset: asset,
      request: request,
      outputURL: partialClipURL(jobId: request.jobId)
    ) else {
      phaseTimings["prepareMs"] = elapsedMilliseconds(since: prepareStarted)
      return failedAndCleanedResult(
        job: job,
        errorCode: "source-or-export-profile-unsupported",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    phaseTimings["prepareMs"] = elapsedMilliseconds(since: prepareStarted)

    guard job.install(exportSession: prepared.exportSession), !job.isCancelled() else {
      return cancelledAndCleanedResult(
        job: job,
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }

    let exportStarted = ProcessInfo.processInfo.systemUptime
    let exportFinished = DispatchSemaphore(value: 0)
    prepared.exportSession.exportAsynchronously {
      exportFinished.signal()
    }
    exportFinished.wait()
    phaseTimings["exportMs"] = elapsedMilliseconds(since: exportStarted)

    if job.isCancelled() || prepared.exportSession.status == .cancelled {
      return cancelledAndCleanedResult(
        job: job,
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    guard prepared.exportSession.status == .completed else {
      return failedAndCleanedResult(
        job: job,
        errorCode: "av-export-failed",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    guard movePartialClipToFinal(jobId: request.jobId) else {
      return failedAndCleanedResult(
        job: job,
        errorCode: "clip-finalization-failed",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }

    let clipInspectionStarted = ProcessInfo.processInfo.systemUptime
    let outputURL = clipURL(jobId: request.jobId)
    guard let clipInspection = inspectClip(
      url: outputURL,
      displaySourceSize: prepared.displaySourceSize,
      sourceAudioPresent: prepared.sourceAudioPresent
    ) else {
      phaseTimings["clipInspectionMs"] = elapsedMilliseconds(
        since: clipInspectionStarted
      )
      return failedAndCleanedResult(
        job: job,
        errorCode: "clip-inspection-unavailable",
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    phaseTimings["clipInspectionMs"] = elapsedMilliseconds(
      since: clipInspectionStarted
    )

    if job.isCancelled() {
      return cancelledAndCleanedResult(
        job: job,
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }

    let thumbnailStarted = ProcessInfo.processInfo.systemUptime
    guard generateThumbnail(
      assetURL: outputURL,
      thumbnailTimeMs: request.thumbnailTimeMs,
      outputURL: thumbnailURL(jobId: request.jobId)
    ) else {
      phaseTimings["thumbnailMs"] = elapsedMilliseconds(since: thumbnailStarted)
      return failedAndCleanedResult(
        job: job,
        errorCode: "thumbnail-generation-failed",
        clip: clipInspection.evidence,
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    phaseTimings["thumbnailMs"] = elapsedMilliseconds(since: thumbnailStarted)

    let thumbnailInspectionStarted = ProcessInfo.processInfo.systemUptime
    guard let thumbnailInspection = inspectThumbnail(
      url: thumbnailURL(jobId: request.jobId)
    ) else {
      phaseTimings["thumbnailInspectionMs"] = elapsedMilliseconds(
        since: thumbnailInspectionStarted
      )
      return failedAndCleanedResult(
        job: job,
        errorCode: "thumbnail-inspection-unavailable",
        clip: clipInspection.evidence,
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }
    phaseTimings["thumbnailInspectionMs"] = elapsedMilliseconds(
      since: thumbnailInspectionStarted
    )

    if job.isCancelled() {
      return cancelledAndCleanedResult(
        job: job,
        phaseTimings: &phaseTimings,
        memory: probe.finish()
      )
    }

    let cleanupStarted = ProcessInfo.processInfo.systemUptime
    cleanupJobDirectory(jobId: request.jobId)
    phaseTimings["cleanupMs"] = elapsedMilliseconds(since: cleanupStarted)
    let cleanup = cleanupSnapshot(jobId: request.jobId)
    let memory = probe.finish()

    guard cleanup.allAbsent else {
      return terminalResult(
        jobId: job.jobId,
        status: "failed",
        supported: true,
        startedAt: job.startedAt,
        startedUptime: job.startedUptime,
        errorCode: "temp-cleanup-failed",
        clip: clipInspection.evidence,
        thumbnail: thumbnailInspection.evidence,
        cleanup: cleanup,
        phaseTimings: phaseTimings,
        memory: memory
      )
    }
    guard clipInspection.profileConforms,
          thumbnailInspection.profileConforms else {
      return terminalResult(
        jobId: job.jobId,
        status: "failed",
        supported: true,
        startedAt: job.startedAt,
        startedUptime: job.startedUptime,
        errorCode: "actual-output-profile-mismatch",
        clip: clipInspection.evidence,
        thumbnail: thumbnailInspection.evidence,
        cleanup: cleanup,
        phaseTimings: phaseTimings,
        memory: memory
      )
    }

    return terminalResult(
      jobId: job.jobId,
      status: "succeeded",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      clip: clipInspection.evidence,
      thumbnail: thumbnailInspection.evidence,
      cleanup: cleanup,
      phaseTimings: phaseTimings,
      memory: memory
    )
  }

  private func cancel(jobId: String) -> [String: Any] {
    terminalCancellation(jobId: jobId)
  }

  private func discard(jobId: String) -> [String: Any] {
    terminalCancellation(jobId: jobId)
  }

  private func cleanup(jobId: String) -> [String: Any] {
    let startedAt = Date()
    let startedUptime = ProcessInfo.processInfo.systemUptime
    var phaseTimings = emptyPhaseTimings()
    let job = matchingActiveJob(jobId: jobId)
    if let job {
      _ = job.requestCancellation(
        at: startedAt,
        uptime: startedUptime
      )
      job.completion.wait()
    }
    let cleanupStarted = ProcessInfo.processInfo.systemUptime
    if isSafeJobId(jobId) {
      cleanupJobDirectory(jobId: jobId)
    }
    phaseTimings["cleanupMs"] = elapsedMilliseconds(since: cleanupStarted)
    let cleanup = isSafeJobId(jobId)
      ? cleanupSnapshot(jobId: jobId)
      : emptyCleanupSnapshot()
    return terminalResult(
      jobId: jobId,
      status: cleanup.allAbsent ? "cleaned" : "failed",
      supported: true,
      startedAt: startedAt,
      startedUptime: startedUptime,
      errorCode: cleanup.allAbsent ? nil : "temp-cleanup-failed",
      cleanup: cleanup,
      phaseTimings: phaseTimings
    )
  }

  private func terminalCancellation(jobId: String) -> [String: Any] {
    let requestDate = Date()
    let requestUptime = ProcessInfo.processInfo.systemUptime
    var mark = MeasurementJob.CancellationMark(
      requestedAt: requestDate,
      requestedUptime: requestUptime
    )
    if let job = matchingActiveJob(jobId: jobId) {
      mark = job.requestCancellation(at: requestDate, uptime: requestUptime)
      job.completion.wait()
    }
    var phaseTimings = emptyPhaseTimings()
    let cleanupStarted = ProcessInfo.processInfo.systemUptime
    if isSafeJobId(jobId) {
      cleanupJobDirectory(jobId: jobId)
    }
    phaseTimings["cleanupMs"] = elapsedMilliseconds(since: cleanupStarted)
    let cleanup = isSafeJobId(jobId)
      ? cleanupSnapshot(jobId: jobId)
      : emptyCleanupSnapshot()
    let finishedAt = Date()
    return terminalResult(
      jobId: jobId,
      status: cleanup.allAbsent ? "cancelled" : "failed",
      supported: true,
      startedAt: requestDate,
      startedUptime: requestUptime,
      errorCode: cleanup.allAbsent ? "cancelled" : "temp-cleanup-failed",
      cleanup: cleanup,
      phaseTimings: phaseTimings,
      cancellationMark: mark,
      cancellationFinishedAt: finishedAt
    )
  }

  private func prepareExport(
    asset: AVAsset,
    request: VideoMeasurementRequestRecord,
    outputURL: URL
  ) -> PreparedExport? {
    let sourceDurationSeconds = CMTimeGetSeconds(asset.duration)
    guard sourceDurationSeconds.isFinite,
          sourceDurationSeconds >= 1,
          sourceDurationSeconds <= 60 else {
      return nil
    }
    let requestedEndSeconds = (request.trimStartMs + request.durationMs) / 1_000
    guard requestedEndSeconds <= sourceDurationSeconds + 0.002,
          let videoTrack = asset.tracks(withMediaType: .video).first else {
      return nil
    }

    let naturalSize = videoTrack.naturalSize
    let sourceRect = CGRect(origin: .zero, size: naturalSize)
    let transformedRect = sourceRect.applying(videoTrack.preferredTransform)
    let displaySize = CGSize(
      width: abs(transformedRect.width),
      height: abs(transformedRect.height)
    )
    guard displaySize.width >= 2, displaySize.height >= 2 else { return nil }

    let longScale = 960 / max(displaySize.width, displaySize.height)
    let shortScale = 540 / min(displaySize.width, displaySize.height)
    let scale = min(1, longScale, shortScale)
    let targetSize = CGSize(
      width: evenFloor(displaySize.width * scale),
      height: evenFloor(displaySize.height * scale)
    )
    guard targetSize.width >= 2, targetSize.height >= 2 else { return nil }

    let nominalFrameRate = Double(videoTrack.nominalFrameRate)
    guard nominalFrameRate.isFinite, nominalFrameRate > 0 else { return nil }

    let videoComposition = AVMutableVideoComposition()
    videoComposition.renderSize = targetSize
    videoComposition.frameDuration = CMTimeMakeWithSeconds(
      1 / nominalFrameRate,
      preferredTimescale: 60_000
    )
    videoComposition.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2
    videoComposition.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2
    videoComposition.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2

    let instruction = AVMutableVideoCompositionInstruction()
    let startTime = CMTimeMakeWithSeconds(
      request.trimStartMs / 1_000,
      preferredTimescale: 60_000
    )
    let duration = CMTimeMakeWithSeconds(
      request.durationMs / 1_000,
      preferredTimescale: 60_000
    )
    instruction.timeRange = CMTimeRange(start: startTime, duration: duration)

    let layerInstruction = AVMutableVideoCompositionLayerInstruction(
      assetTrack: videoTrack
    )
    let translated = videoTrack.preferredTransform.concatenating(
      CGAffineTransform(
        translationX: -transformedRect.origin.x,
        y: -transformedRect.origin.y
      )
    )
    let normalized = translated.concatenating(
      CGAffineTransform(
        scaleX: targetSize.width / displaySize.width,
        y: targetSize.height / displaySize.height
      )
    )
    layerInstruction.setTransform(normalized, at: startTime)
    instruction.layerInstructions = [layerInstruction]
    videoComposition.instructions = [instruction]

    guard let exportSession = AVAssetExportSession(
      asset: asset,
      presetName: AVAssetExportPresetHighestQuality
    ), exportSession.supportedFileTypes.contains(.mp4) else {
      return nil
    }
    exportSession.outputURL = outputURL
    exportSession.outputFileType = .mp4
    exportSession.timeRange = instruction.timeRange
    exportSession.videoComposition = videoComposition
    exportSession.metadataItemFilter = AVMetadataItemFilter.forSharing()
    exportSession.shouldOptimizeForNetworkUse = false
    return PreparedExport(
      displaySourceSize: displaySize,
      exportSession: exportSession,
      sourceAudioPresent: !asset.tracks(withMediaType: .audio).isEmpty
    )
  }

  private func inspectClip(
    url: URL,
    displaySourceSize: CGSize,
    sourceAudioPresent: Bool
  ) -> ClipInspection? {
    guard let fileBytes = fileSize(url: url),
          fileBytes > 0,
          let signature = inspectMp4Signature(url: url) else {
      return nil
    }
    let asset = AVURLAsset(
      url: url,
      options: [AVURLAssetPreferPreciseDurationAndTimingKey: true]
    )
    guard let videoTrack = asset.tracks(withMediaType: .video).first,
          let videoFormat = videoTrack.formatDescriptions.first as? CMFormatDescription else {
      return nil
    }
    let audioTracks = asset.tracks(withMediaType: .audio)
    let audioCodec: String?
    if let audioTrack = audioTracks.first,
       let audioFormat = audioTrack.formatDescriptions.first as? CMFormatDescription {
      audioCodec = fourCC(CMFormatDescriptionGetMediaSubType(audioFormat))
    } else {
      audioCodec = nil
    }

    let encodedDimensions = CMVideoFormatDescriptionGetDimensions(videoFormat)
    let encodedWidth = Int(encodedDimensions.width)
    let encodedHeight = Int(encodedDimensions.height)
    let outputRect = CGRect(
      origin: .zero,
      size: videoTrack.naturalSize
    ).applying(videoTrack.preferredTransform)
    let displayWidth = Int(abs(outputRect.width).rounded())
    let displayHeight = Int(abs(outputRect.height).rounded())
    let transformIdentity = isIdentity(videoTrack.preferredTransform)
    let displayMatchesEncoded =
      displayWidth == encodedWidth && displayHeight == encodedHeight
    let sourceAspectRatio = Double(
      displaySourceSize.width / displaySourceSize.height
    )
    let outputAspectRatio =
      Double(displayWidth) / Double(displayHeight)
    let aspectRatioPreserved =
      sourceAspectRatio.isFinite &&
      outputAspectRatio.isFinite &&
      abs(outputAspectRatio - sourceAspectRatio) /
        max(sourceAspectRatio, 0.0001) <= 0.01
    let neverUpscaled =
      Double(displayWidth) <= displaySourceSize.width + 0.5 &&
      Double(displayHeight) <= displaySourceSize.height + 0.5

    let color = inspectColor(formatDescription: videoFormat)
    let metadataKeys = clipMetadataKeys(asset: asset)
    let privacy = inspectPrivacy(
      metadataKeys: metadataKeys,
      allowedMetadataKeys: Set<String>()
    )
    let durationMs = CMTimeGetSeconds(asset.duration) * 1_000
    let frameRate = Double(videoTrack.nominalFrameRate)
    let videoCodec = fourCC(CMFormatDescriptionGetMediaSubType(videoFormat))
    let audioPresent = !audioTracks.isEmpty

    var colorEvidence: [String: Any] = [
      "bitDepthEvidence": color.bitDepth == nil ? "unavailable" : "measured",
      "matrixTag": color.matrixTag,
      "primariesTag": color.primariesTag,
      "sdr": color.sdr,
      "transferTag": color.transferTag,
    ]
    if let bitDepth = color.bitDepth {
      colorEvidence["bitDepth"] = bitDepth
    }
    var evidence: [String: Any] = [
      "aspectRatioPreserved": aspectRatioPreserved,
      "audioPresent": audioPresent,
      "bytes": fileBytes,
      "color": colorEvidence,
      "container": "mp4",
      "displayHeight": displayHeight,
      "displayWidth": displayWidth,
      "durationMs": durationMs,
      "encodedHeight": encodedHeight,
      "encodedWidth": encodedWidth,
      "frameRate": frameRate,
      "metadataKeys": metadataKeys,
      "neverUpscaled": neverUpscaled,
      "orientation": [
        "applied": transformIdentity && displayMatchesEncoded,
        "displayMatchesEncoded": displayMatchesEncoded,
        "outputTransformIdentity": transformIdentity,
      ],
      "privacy": privacy.evidence,
      "signature": signature.evidence,
      "sourceAudioPresent": sourceAudioPresent,
      "videoCodec": videoCodec,
    ]
    if let audioCodec {
      evidence["audioCodec"] = audioCodec
    }

    let dimensionsConform =
      max(displayWidth, displayHeight) <= 960 &&
      min(displayWidth, displayHeight) <= 540
    let audioConforms =
      audioPresent == sourceAudioPresent &&
      (!audioPresent || audioCodec == "mp4a")
    let profileConforms =
      durationMs.isFinite &&
      durationMs >= 1_000 &&
      durationMs <= 5_000 &&
      signature.matchesMp4 &&
      videoCodec == "avc1" &&
      audioConforms &&
      fileBytes > 0 &&
      encodedWidth > 0 &&
      encodedHeight > 0 &&
      dimensionsConform &&
      aspectRatioPreserved &&
      neverUpscaled &&
      transformIdentity &&
      displayMatchesEncoded &&
      frameRate.isFinite &&
      frameRate > 0 &&
      color.sdr &&
      privacy.passed
    evidence["profileConforms"] = profileConforms
    return ClipInspection(
      evidence: evidence,
      profileConforms: profileConforms
    )
  }

  private func generateThumbnail(
    assetURL: URL,
    thumbnailTimeMs: Double,
    outputURL: URL
  ) -> Bool {
    let asset = AVURLAsset(url: assetURL)
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    generator.maximumSize = CGSize(width: 512, height: 512)
    let requestedTime = CMTimeMakeWithSeconds(
      thumbnailTimeMs / 1_000,
      preferredTimescale: 60_000
    )
    guard let image = try? generator.copyCGImage(
      at: requestedTime,
      actualTime: nil
    ), let destination = CGImageDestinationCreateWithURL(
      outputURL as CFURL,
      UTType.jpeg.identifier as CFString,
      1,
      nil
    ) else {
      return false
    }
    let properties: [CFString: Any] = [
      kCGImageDestinationLossyCompressionQuality: 0.84,
    ]
    CGImageDestinationAddImage(destination, image, properties as CFDictionary)
    return CGImageDestinationFinalize(destination)
  }

  private func inspectThumbnail(url: URL) -> ThumbnailInspection? {
    guard let bytes = fileSize(url: url),
          bytes > 0,
          let prefix = try? Data(contentsOf: url, options: [.mappedIfSafe]).prefix(3),
          Array(prefix) == [0xff, 0xd8, 0xff],
          let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let properties = CGImageSourceCopyPropertiesAtIndex(
            source,
            0,
            nil
          ) as? [CFString: Any],
          let width = numberValue(properties[kCGImagePropertyPixelWidth]),
          let height = numberValue(properties[kCGImagePropertyPixelHeight]) else {
      return nil
    }
    let metadataEntries = flattenedMetadataEntries(properties as NSDictionary)
    let metadataKeys = metadataEntries.map(\.key)
    let allowedMetadataKeys = Set(metadataEntries.compactMap { entry in
      isAllowedThumbnailMetadataEntry(entry) ? entry.key : nil
    })
    let embeddedMetadataKeys = metadataEntries.compactMap { entry in
      entry.key.hasPrefix("{") && !allowedMetadataKeys.contains(entry.key)
        ? entry.key
        : nil
    }
    let privacy = inspectPrivacy(
      metadataKeys: metadataKeys,
      allowedMetadataKeys: allowedMetadataKeys
    )
    let orientationApplied = properties[kCGImagePropertyOrientation] == nil
    let profileConforms =
      max(width, height) <= 512 &&
      min(width, height) > 0 &&
      embeddedMetadataKeys.isEmpty &&
      privacy.passed &&
      orientationApplied
    return ThumbnailInspection(
      evidence: [
        "bytes": bytes,
        "embeddedMetadataKeys": embeddedMetadataKeys,
        "format": "jpeg",
        "height": height,
        "metadataKeys": metadataKeys,
        "orientationApplied": orientationApplied,
        "privacy": privacy.evidence,
        "profileConforms": profileConforms,
        "signatureMatches": true,
        "width": width,
      ],
      profileConforms: profileConforms
    )
  }

  private func inspectColor(
    formatDescription: CMFormatDescription
  ) -> (
    primariesTag: String,
    transferTag: String,
    matrixTag: String,
    bitDepth: Int?,
    sdr: Bool
  ) {
    let extensions =
      CMFormatDescriptionGetExtensions(formatDescription) as NSDictionary
    let primaries = extensionString(
      extensions,
      key: kCVImageBufferColorPrimariesKey
    )
    let transfer = extensionString(
      extensions,
      key: kCVImageBufferTransferFunctionKey
    )
    let matrix = extensionString(
      extensions,
      key: kCVImageBufferYCbCrMatrixKey
    )
    let bitDepth = numberValue(
      extensions[kCMFormatDescriptionExtension_BitsPerComponent]
    )
    let has709 =
      primaries.lowercased().contains("709") &&
      transfer.lowercased().contains("709") &&
      matrix.lowercased().contains("709")
    let sdr = has709 && (bitDepth == nil || bitDepth! <= 8)
    return (primaries, transfer, matrix, bitDepth, sdr)
  }

  private func clipMetadataKeys(asset: AVAsset) -> [String] {
    var items = asset.commonMetadata
    for format in asset.availableMetadataFormats {
      items.append(contentsOf: asset.metadata(forFormat: format))
    }
    return Array(Set(items.map { item in
      if let identifier = item.identifier?.rawValue {
        return identifier
      }
      let keySpace = item.keySpace?.rawValue ?? "unknown"
      let key = item.key.map { String(describing: $0) } ?? "unknown"
      return "\(keySpace):\(key)"
    })).sorted()
  }

  private func inspectPrivacy(
    metadataKeys: [String],
    allowedMetadataKeys: Set<String>
  ) -> (
    evidence: [String: Any],
    passed: Bool
  ) {
    let locationTerms = [
      "location", "gps", "latitude", "longitude", "iso6709",
    ]
    let userTerms = [
      "artist", "author", "comment", "copyright", "creator", "device",
      "description", "make", "model", "owner", "software", "title", "user",
    ]
    let locationKeys = metadataKeys.filter { key in
      let normalized = key.lowercased()
      return locationTerms.contains { normalized.contains($0) }
    }
    let userKeys = metadataKeys.filter { key in
      let normalized = key.lowercased()
      return userTerms.contains { normalized.contains($0) }
    }
    let classifiedKeys = Set(locationKeys + userKeys)
    let unclassifiedKeys = metadataKeys.filter { key in
      !classifiedKeys.contains(key) && !allowedMetadataKeys.contains(key)
    }
    let passed =
      locationKeys.isEmpty &&
      userKeys.isEmpty &&
      unclassifiedKeys.isEmpty
    return (
      [
        "locationMetadataKeys": locationKeys,
        "passed": passed,
        "unclassifiedMetadataKeys": unclassifiedKeys,
        "userIdentifyingMetadataKeys": userKeys,
      ],
      passed
    )
  }

  private struct MetadataEntry {
    let isDictionary: Bool
    let key: String
    let value: Any
  }

  private func flattenedMetadataEntries(
    _ dictionary: NSDictionary,
    prefix: String? = nil
  ) -> [MetadataEntry] {
    var entries: [MetadataEntry] = []
    for rawKey in dictionary.allKeys {
      guard let value = dictionary[rawKey] else { continue }
      let key = String(describing: rawKey)
      let path = prefix.map { "\($0).\(key)" } ?? key
      if let nested = value as? NSDictionary {
        entries.append(
          MetadataEntry(isDictionary: true, key: path, value: value)
        )
        entries.append(
          contentsOf: flattenedMetadataEntries(nested, prefix: path)
        )
      } else {
        entries.append(
          MetadataEntry(isDictionary: false, key: path, value: value)
        )
      }
    }
    return entries.sorted { $0.key < $1.key }
  }

  private func isAllowedThumbnailMetadataEntry(
    _ entry: MetadataEntry
  ) -> Bool {
    let pixelWidth = String(describing: kCGImagePropertyPixelWidth)
    let pixelHeight = String(describing: kCGImagePropertyPixelHeight)
    let colorModel = String(describing: kCGImagePropertyColorModel)
    let depth = String(describing: kCGImagePropertyDepth)
    let hasAlpha = String(describing: kCGImagePropertyHasAlpha)
    let profileName = String(describing: kCGImagePropertyProfileName)
    let jfif = String(describing: kCGImagePropertyJFIFDictionary)
    let jfifVersion =
      "\(jfif).\(String(describing: kCGImagePropertyJFIFVersion))"
    let jfifXDensity =
      "\(jfif).\(String(describing: kCGImagePropertyJFIFXDensity))"
    let jfifYDensity =
      "\(jfif).\(String(describing: kCGImagePropertyJFIFYDensity))"
    let jfifDensityUnit =
      "\(jfif).\(String(describing: kCGImagePropertyJFIFDensityUnit))"
    let jfifIsProgressive =
      "\(jfif).\(String(describing: kCGImagePropertyJFIFIsProgressive))"

    switch entry.key {
    case pixelWidth, pixelHeight:
      guard let value = numberValue(entry.value) else { return false }
      return !entry.isDictionary && value > 0 && value <= 512
    case colorModel:
      return !entry.isDictionary && String(describing: entry.value) == "RGB"
    case depth:
      return !entry.isDictionary && numberValue(entry.value) == 8
    case hasAlpha:
      return !entry.isDictionary && numberValue(entry.value) == 0
    case profileName:
      let normalized = String(describing: entry.value).lowercased()
      return !entry.isDictionary &&
        (normalized == "srgb" || normalized == "srgb iec61966-2.1")
    case jfif:
      return entry.isDictionary
    case jfifVersion:
      guard let version = entry.value as? [NSNumber] else { return false }
      return !entry.isDictionary &&
        version.count == 2 &&
        version.allSatisfy { $0.intValue >= 0 }
    case jfifXDensity, jfifYDensity:
      guard let density = numberValue(entry.value) else { return false }
      return !entry.isDictionary && density > 0
    case jfifDensityUnit:
      guard let unit = numberValue(entry.value) else { return false }
      return !entry.isDictionary && (0...2).contains(unit)
    case jfifIsProgressive:
      return !entry.isDictionary && entry.value is NSNumber
    default:
      return false
    }
  }

  private func inspectMp4Signature(
    url: URL
  ) -> (
    evidence: [String: Any],
    matchesMp4: Bool
  )? {
    guard let handle = try? FileHandle(forReadingFrom: url) else { return nil }
    defer { try? handle.close() }
    guard let data = try? handle.read(upToCount: 64),
          data.count >= 16 else {
      return nil
    }
    let boxType = ascii(data, start: 4, count: 4)
    let majorBrand = ascii(data, start: 8, count: 4)
    var compatibleBrands: [String] = []
    var offset = 16
    while offset + 4 <= data.count {
      compatibleBrands.append(ascii(data, start: offset, count: 4))
      offset += 4
    }
    let allowedBrands: Set<String> = [
      "avc1", "iso2", "iso5", "iso6", "isom", "M4V ", "mp41", "mp42",
    ]
    let matchesMp4 =
      boxType == "ftyp" &&
      (allowedBrands.contains(majorBrand) ||
        compatibleBrands.contains { allowedBrands.contains($0) })
    return (
      [
        "compatibleBrands": compatibleBrands,
        "majorBrand": majorBrand,
        "matchesMp4": matchesMp4,
        "type": "iso-bmff-ftyp",
      ],
      matchesMp4
    )
  }

  private func failedAndCleanedResult(
    job: MeasurementJob,
    errorCode: String,
    clip: [String: Any]? = nil,
    thumbnail: [String: Any]? = nil,
    phaseTimings: inout [String: Double],
    memory: ProcessFootprintMeasurement
  ) -> [String: Any] {
    let cleanupStarted = ProcessInfo.processInfo.systemUptime
    cleanupJobDirectory(jobId: job.jobId)
    phaseTimings["cleanupMs"] = elapsedMilliseconds(since: cleanupStarted)
    return terminalResult(
      jobId: job.jobId,
      status: "failed",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      errorCode: errorCode,
      clip: clip,
      thumbnail: thumbnail,
      cleanup: cleanupSnapshot(jobId: job.jobId),
      phaseTimings: phaseTimings,
      memory: memory
    )
  }

  private func cancelledAndCleanedResult(
    job: MeasurementJob,
    phaseTimings: inout [String: Double],
    memory: ProcessFootprintMeasurement
  ) -> [String: Any] {
    let cleanupStarted = ProcessInfo.processInfo.systemUptime
    cleanupJobDirectory(jobId: job.jobId)
    phaseTimings["cleanupMs"] = elapsedMilliseconds(since: cleanupStarted)
    let finishedAt = Date()
    return terminalResult(
      jobId: job.jobId,
      status: "cancelled",
      supported: true,
      startedAt: job.startedAt,
      startedUptime: job.startedUptime,
      errorCode: "cancelled",
      cleanup: cleanupSnapshot(jobId: job.jobId),
      phaseTimings: phaseTimings,
      memory: memory,
      cancellationMark: job.currentCancellationMark(),
      cancellationFinishedAt: finishedAt
    )
  }

  private func terminalResult(
    jobId: String,
    status: String,
    supported: Bool,
    startedAt: Date,
    startedUptime: TimeInterval,
    errorCode: String? = nil,
    clip: [String: Any]? = nil,
    thumbnail: [String: Any]? = nil,
    cleanup: CleanupSnapshot,
    phaseTimings suppliedPhaseTimings: [String: Double]? = nil,
    memory: ProcessFootprintMeasurement? = nil,
    cancellationMark: MeasurementJob.CancellationMark? = nil,
    cancellationFinishedAt: Date? = nil
  ) -> [String: Any] {
    let finishedAt = cancellationFinishedAt ?? Date()
    let duration = max(
      0,
      (ProcessInfo.processInfo.systemUptime - startedUptime) * 1_000
    )
    var value: [String: Any] = [
      "cleanup": cleanupEvidence(cleanup),
      "durationMs": duration.isFinite ? duration : 0,
      "finishedAt": iso8601(finishedAt),
      "jobId": jobId,
      "m5Passed": false,
      "measurementOnly": true,
      "promotionEligible": false,
      "schemaVersion": 1,
      "startedAt": iso8601(startedAt),
      "status": status,
      "supported": supported,
      "uploadAllowed": false,
    ]
    if let errorCode { value["errorCode"] = errorCode }
    if let clip { value["clip"] = clip }
    if let thumbnail { value["thumbnail"] = thumbnail }
    if var phaseTimings = suppliedPhaseTimings {
      phaseTimings["totalMs"] = duration.isFinite ? duration : 0
      value["phaseTimings"] = phaseTimings
    }
    if let memory,
       let before = memory.beforeBytes,
       let after = memory.afterBytes,
       let maximum = memory.maxSampledBytes {
      value["processFootprint"] = [
        "afterBytes": after,
        "beforeBytes": before,
        "maxSampledBytes": maximum,
        "sampleCount": memory.sampleCount,
        "samplingIntervalMs": memory.samplingIntervalMs,
      ]
    }
    if let cancellationMark {
      value["cancellation"] = [
        "finishedAt": iso8601(finishedAt),
        "idempotent": true,
        "lateResultSuppressed": true,
        "latencyMs": max(
          0,
          (ProcessInfo.processInfo.systemUptime -
            cancellationMark.requestedUptime) * 1_000
        ),
        "requestedAt": iso8601(cancellationMark.requestedAt),
        "terminal": true,
      ]
    }
    addDeviceMetadata(to: &value)
    return value
  }

  private func begin(job: MeasurementJob) -> Bool {
    stateLock.lock()
    defer { stateLock.unlock() }
    guard activeJob == nil else { return false }
    activeJob = job
    return true
  }

  private func finish(job: MeasurementJob) {
    stateLock.lock()
    if activeJob?.token == job.token {
      activeJob = nil
    }
    stateLock.unlock()
    job.finish()
  }

  private func matchingActiveJob(jobId: String) -> MeasurementJob? {
    stateLock.lock()
    defer { stateLock.unlock() }
    guard activeJob?.jobId == jobId else { return nil }
    return activeJob
  }

  private func cancelAndCleanupActiveJob() {
    let job: MeasurementJob?
    stateLock.lock()
    job = activeJob
    stateLock.unlock()
    if let job {
      _ = job.requestCancellation(
        at: Date(),
        uptime: ProcessInfo.processInfo.systemUptime
      )
      job.completion.wait()
      cleanupJobDirectory(jobId: job.jobId)
    }
  }

  private func validatedPrivateFixtureURL(
    fixtureUrl: String,
    rootUrl: String
  ) -> URL? {
    guard let fixture = URL(string: fixtureUrl),
          let root = URL(string: rootUrl),
          fixture.isFileURL,
          root.isFileURL,
          (fixture.host ?? "").isEmpty,
          (root.host ?? "").isEmpty,
          fixture.query == nil,
          fixture.fragment == nil,
          root.query == nil,
          root.fragment == nil else {
      return nil
    }
    let resolvedFixture = fixture
      .resolvingSymlinksInPath()
      .standardizedFileURL
    let resolvedRoot = root
      .resolvingSymlinksInPath()
      .standardizedFileURL
    let appHome = URL(fileURLWithPath: NSHomeDirectory(), isDirectory: true)
      .resolvingSymlinksInPath()
      .standardizedFileURL
    guard isStrictChild(resolvedRoot, of: appHome),
          isStrictChild(resolvedFixture, of: resolvedRoot) else {
      return nil
    }
    var rootIsDirectory = ObjCBool(false)
    var fixtureIsDirectory = ObjCBool(false)
    guard FileManager.default.fileExists(
      atPath: resolvedRoot.path,
      isDirectory: &rootIsDirectory
    ), rootIsDirectory.boolValue,
    FileManager.default.fileExists(
      atPath: resolvedFixture.path,
      isDirectory: &fixtureIsDirectory
    ), !fixtureIsDirectory.boolValue else {
      return nil
    }
    return resolvedFixture
  }

  private func isStrictChild(_ child: URL, of parent: URL) -> Bool {
    let childComponents = child.pathComponents
    let parentComponents = parent.pathComponents
    return childComponents.count > parentComponents.count &&
      Array(childComponents.prefix(parentComponents.count)) == parentComponents
  }

  private var tempRootDirectory: URL {
    FileManager.default.temporaryDirectory
      .appendingPathComponent("video-measurement-spike", isDirectory: true)
      .standardizedFileURL
  }

  private func jobDirectory(jobId: String) -> URL {
    tempRootDirectory
      .appendingPathComponent(jobId, isDirectory: true)
      .standardizedFileURL
  }

  private func partialClipURL(jobId: String) -> URL {
    jobDirectory(jobId: jobId)
      .appendingPathComponent("clip.partial.mp4", isDirectory: false)
  }

  private func clipURL(jobId: String) -> URL {
    jobDirectory(jobId: jobId)
      .appendingPathComponent("clip.mp4", isDirectory: false)
  }

  private func thumbnailURL(jobId: String) -> URL {
    jobDirectory(jobId: jobId)
      .appendingPathComponent("thumbnail.jpg", isDirectory: false)
  }

  private func prepareJobDirectory(jobId: String) -> Bool {
    let directory = jobDirectory(jobId: jobId)
    cleanupJobDirectory(jobId: jobId)
    do {
      try FileManager.default.createDirectory(
        at: directory,
        withIntermediateDirectories: true,
        attributes: nil
      )
      return true
    } catch {
      return false
    }
  }

  private func movePartialClipToFinal(jobId: String) -> Bool {
    let partial = partialClipURL(jobId: jobId)
    let final = clipURL(jobId: jobId)
    do {
      if FileManager.default.fileExists(atPath: final.path) {
        try FileManager.default.removeItem(at: final)
      }
      try FileManager.default.moveItem(at: partial, to: final)
      return true
    } catch {
      return false
    }
  }

  private func cleanupJobDirectory(jobId: String) {
    let directory = jobDirectory(jobId: jobId)
    guard directory.deletingLastPathComponent().standardizedFileURL ==
            tempRootDirectory else {
      return
    }
    if FileManager.default.fileExists(atPath: directory.path) {
      try? FileManager.default.removeItem(at: directory)
    }
    let rootEntries = try? FileManager.default.contentsOfDirectory(
      at: tempRootDirectory,
      includingPropertiesForKeys: nil,
      options: [.skipsHiddenFiles]
    )
    if rootEntries?.isEmpty == true {
      try? FileManager.default.removeItem(at: tempRootDirectory)
    }
  }

  private func cleanupSnapshot(jobId: String) -> CleanupSnapshot {
    let directory = jobDirectory(jobId: jobId)
    let clip = clipURL(jobId: jobId)
    let partial = partialClipURL(jobId: jobId)
    let thumbnail = thumbnailURL(jobId: jobId)
    let entries = (try? FileManager.default.contentsOfDirectory(
      at: directory,
      includingPropertiesForKeys: [.fileSizeKey, .isRegularFileKey],
      options: []
    )) ?? []
    let regularFiles = entries.filter { url in
      (try? url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true
    }
    let residueBytes = regularFiles.reduce(0) { total, url in
      total + ((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
    }
    let clipExists = FileManager.default.fileExists(atPath: clip.path)
    let partialExists = FileManager.default.fileExists(atPath: partial.path)
    let thumbnailExists = FileManager.default.fileExists(atPath: thumbnail.path)
    let directoryExists = FileManager.default.fileExists(atPath: directory.path)
    let allAbsent =
      !clipExists &&
      !partialExists &&
      !thumbnailExists &&
      !directoryExists &&
      regularFiles.isEmpty &&
      residueBytes == 0
    return CleanupSnapshot(
      allAbsent: allAbsent,
      capturedAt: Date(),
      clipExists: clipExists,
      jobDirectoryExists: directoryExists,
      partialFileExists: partialExists,
      residueBytes: residueBytes,
      residueCount: regularFiles.count,
      thumbnailExists: thumbnailExists
    )
  }

  private func emptyCleanupSnapshot() -> CleanupSnapshot {
    CleanupSnapshot(
      allAbsent: true,
      capturedAt: Date(),
      clipExists: false,
      jobDirectoryExists: false,
      partialFileExists: false,
      residueBytes: 0,
      residueCount: 0,
      thumbnailExists: false
    )
  }

  private func cleanupEvidence(_ snapshot: CleanupSnapshot) -> [String: Any] {
    [
      "allAbsent": snapshot.allAbsent,
      "capturedAt": iso8601(snapshot.capturedAt),
      "clipExists": snapshot.clipExists,
      "jobDirectoryExists": snapshot.jobDirectoryExists,
      "partialFileExists": snapshot.partialFileExists,
      "residueBytes": snapshot.residueBytes,
      "residueCount": snapshot.residueCount,
      "thumbnailExists": snapshot.thumbnailExists,
    ]
  }

  private func fileSize(url: URL) -> Int? {
    try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize
  }

  private func ascii(_ data: Data, start: Int, count: Int) -> String {
    guard start >= 0, count >= 0, start + count <= data.count else {
      return ""
    }
    return String(
      bytes: data[start..<(start + count)],
      encoding: .ascii
    ) ?? ""
  }

  private func fourCC(_ value: FourCharCode) -> String {
    let bytes: [UInt8] = [
      UInt8((value >> 24) & 0xff),
      UInt8((value >> 16) & 0xff),
      UInt8((value >> 8) & 0xff),
      UInt8(value & 0xff),
    ]
    return String(bytes: bytes, encoding: .ascii) ?? ""
  }

  private func numberValue(_ value: Any?) -> Int? {
    if let number = value as? NSNumber {
      return number.intValue
    }
    if let value = value as? Int {
      return value
    }
    return nil
  }

  private func extensionString(
    _ extensions: NSDictionary,
    key: CFString
  ) -> String {
    guard let value = extensions[key] else { return "unavailable" }
    return String(describing: value)
  }

  private func isIdentity(_ transform: CGAffineTransform) -> Bool {
    let tolerance = 0.0001
    return abs(transform.a - 1) <= tolerance &&
      abs(transform.b) <= tolerance &&
      abs(transform.c) <= tolerance &&
      abs(transform.d - 1) <= tolerance &&
      abs(transform.tx) <= tolerance &&
      abs(transform.ty) <= tolerance
  }

  private func evenFloor(_ value: CGFloat) -> CGFloat {
    max(2, floor(value / 2) * 2)
  }

  private func emptyPhaseTimings() -> [String: Double] {
    [
      "cleanupMs": 0,
      "clipInspectionMs": 0,
      "exportMs": 0,
      "prepareMs": 0,
      "thumbnailInspectionMs": 0,
      "thumbnailMs": 0,
      "totalMs": 0,
    ]
  }

  private func addDeviceMetadata(to value: inout [String: Any]) {
    #if os(iOS)
    let device = UIDevice.current
    device.isBatteryMonitoringEnabled = true
    var evidence: [String: Any] = [
      "batteryMetadataOnly": true,
      "batteryState": batteryStateName(device.batteryState),
      "hardwareModelIdentifier": hardwareModelIdentifier(),
      "iosSystemVersion": device.systemVersion,
      "thermalState": thermalStateName(ProcessInfo.processInfo.thermalState),
    ]
    if device.batteryLevel >= 0 {
      evidence["batteryLevelFraction"] = Double(device.batteryLevel)
    }
    value["device"] = evidence
    #endif
  }

  private func batteryStateName(_ state: UIDevice.BatteryState) -> String {
    switch state {
    case .unplugged: return "unplugged"
    case .charging: return "charging"
    case .full: return "full"
    default: return "unknown"
    }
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

  private func elapsedMilliseconds(since start: TimeInterval) -> Double {
    max(0, (ProcessInfo.processInfo.systemUptime - start) * 1_000)
  }

  private func iso8601(_ date: Date) -> String {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter.string(from: date)
  }

  private func isSafeJobId(_ value: String) -> Bool {
    value.range(
      of: "^video-measurement-[a-z0-9-]{1,48}$",
      options: .regularExpression
    ) != nil
  }
}
