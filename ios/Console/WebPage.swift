//  Shows one page from the folder Web, filling the whole screen.

import AVFoundation
import CoreMotion
import UIKit
import WebKit

final class WebPage: UIViewController, WKNavigationDelegate {
    static let phone = "phone.html"
    static let tv = "tv.html"
    static let folder = Bundle.main.bundleURL.appendingPathComponent("Web", isDirectory: true)

    private let file: String
    private let onLoaded: () -> Void
    private var isLoaded = false
    private lazy var web: WKWebView = {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.userContentController.add(MessageHub.shared, name: "console")
        return WKWebView(frame: .zero, configuration: configuration)
    }()

    init(file: String, onLoaded: @escaping () -> Void) {
        self.file = file
        self.onLoaded = onLoaded
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("not supported") }

    override func loadView() {
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.075, green: 0.125, blue: 0.3, alpha: 1)
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        load()
    }

    // MARK: Loading

    /// Has this page finished loading?
    func shows(_ name: String) -> Bool { isLoaded && web.url?.lastPathComponent == name }

    func load() {
        isLoaded = false
        scan(in: nil)
        web.loadFileURL(Self.folder.appendingPathComponent(file), allowingReadAccessTo: Self.folder)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        isLoaded = true
        scan(in: nil)
        if MessageHub.shared.phone === self { MessageHub.shared.phonePageLoaded() }
        onLoaded()
    }

    // iOS ends web pages when memory runs low. Then load again instead of showing an empty area.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    // MARK: Talking to the page

    /// Calls a function of the page with one value.
    func call(_ function: String, _ value: Any) {
        guard isLoaded else { return }
        web.callAsyncJavaScript("window[name](value)", arguments: ["name": function, "value": value], in: nil, in: .page)
    }

    /// Where the top edge of the phone points. Comes up to 100 times per second, hence the short way.
    func sendPointer(_ data: CMDeviceMotion) {
        guard isLoaded else { return }
        let m = data.attitude.rotationMatrix, w = data.rotationRate
        let ahead = 0.03     // predicts the rotation a little, to make up for part of the AirPlay delay
        let x = m.m21 + (m.m31 * w.x - m.m11 * w.z) * ahead
        let y = m.m22 + (m.m32 * w.x - m.m12 * w.z) * ahead
        let z = m.m23 + (m.m33 * w.x - m.m13 * w.z) * ahead
        web.evaluateJavaScript("pointer([\(x),\(y),\(z)],\(data.timestamp * 1000))", completionHandler: nil)
    }

    /// Axes of the phone in the room, rotation, acceleration without gravity, time. For games that evaluate swings themselves.
    func sendMotion(_ data: CMDeviceMotion) {
        guard isLoaded else { return }
        let m = data.attitude.rotationMatrix, w = data.rotationRate, a = data.userAcceleration
        let numbers = [m.m11, m.m12, m.m13, m.m21, m.m22, m.m23, m.m31, m.m32, m.m33, w.x, w.y, w.z, a.x, a.y, a.z, data.timestamp]
        web.evaluateJavaScript("motionData(\(numbers))", completionHandler: nil)
    }

    // MARK: Camera

    private var scanner: CodeScanner?
    private var scannerFrame: CGRect?

    /// Shows the camera at this place of the page, nil closes it.
    func scan(in frame: CGRect?) {
        scannerFrame = frame
        guard let frame else { return closeScanner() }
        if let scanner { scanner.frame = frame; return }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: openScanner(in: frame)
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] _ in
                DispatchQueue.main.async { if let self, let frame = self.scannerFrame { self.scan(in: frame) } }
            }
        default: call("cameraOn", "forbidden")
        }
    }

    private func openScanner(in frame: CGRect) {
        guard let scanner = CodeScanner(onCode: { [weak self] in self?.call("code", $0) }) else { return call("cameraOn", "missing") }
        call("cameraOn", "")
        scanner.frame = frame
        scanner.alpha = 0
        web.addSubview(scanner)
        scanner.start()
        self.scanner = scanner
        UIView.animate(withDuration: 0.35, delay: 0.15) { scanner.alpha = 1 }
    }

    private func closeScanner() {
        guard let scanner else { return }
        self.scanner = nil
        scanner.stop()
        UIView.animate(withDuration: 0.15, animations: { scanner.alpha = 0 }, completion: { _ in scanner.removeFromSuperview() })
    }

    // MARK: Screen edges

    /// In the game you pull at the top for the pause. There the first pull should not open the notification center.
    /// Otherwise the top edge stays free, because the TV is connected in the control center.
    var isInGame = false { didSet { if isInGame != oldValue { setNeedsUpdateOfScreenEdgesDeferringSystemGestures() } } }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { isInGame ? [.top, .bottom] : .bottom }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
}
