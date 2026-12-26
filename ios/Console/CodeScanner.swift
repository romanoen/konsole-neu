//  Camera picture that reads QR codes. Lies as a window on top of the phone page.

import AVFoundation
import UIKit

final class CodeScanner: UIView, AVCaptureMetadataOutputObjectsDelegate {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }

    private let session = AVCaptureSession()
    private let queue = DispatchQueue(label: "scanner")
    private let onCode: (String) -> Void

    /// nil if there is no camera
    init?(onCode: @escaping (String) -> Void) {
        self.onCode = onCode
        super.init(frame: .zero)
        let output = AVCaptureMetadataOutput()
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input), session.canAddOutput(output) else { return nil }
        session.addInput(input)
        session.addOutput(output)
        output.setMetadataObjectsDelegate(self, queue: .main)
        output.metadataObjectTypes = [.qr]
        // The TV is a few meters away, a bit of zoom helps with reading
        if (try? device.lockForConfiguration()) != nil {
            device.videoZoomFactor = min(1.6, device.activeFormat.videoMaxZoomFactor)
            device.unlockForConfiguration()
        }
        let preview = layer as? AVCaptureVideoPreviewLayer
        preview?.session = session
        preview?.videoGravity = .resizeAspectFill
        layer.cornerRadius = 34
        layer.cornerCurve = .continuous
        clipsToBounds = true
        isUserInteractionEnabled = false
    }

    required init?(coder: NSCoder) { fatalError("not supported") }

    func start() { queue.async { [session] in session.startRunning() } }
    func stop() { queue.async { [session] in session.stopRunning() } }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput objects: [AVMetadataObject], from connection: AVCaptureConnection) {
        if let text = (objects.first as? AVMetadataMachineReadableCodeObject)?.stringValue { onCode(text) }
    }
}
