//  Passes messages between the phone page and the TV page and answers those meant for the app itself.
//  All topics are listed in docs/architecture.md.

import AVFoundation
import CoreMotion
import UIKit
import WebKit

@MainActor
final class MessageHub: NSObject, WKScriptMessageHandler {
    static let shared = MessageHub()

    weak var phone: WebPage?
    weak var tv: WebPage? { didSet { reportTv() } }

    private let haptics = Haptics()
    private let phoneSounds = PhoneSounds()
    private let dimmer = ScreenDimmer()
    private lazy var motion = MotionSensor { [weak self] data, isRaw in
        if isRaw { self?.phone?.sendMotion(data) } else { self?.tv?.sendPointer(data) }
    }
    private lazy var server: PartyServer = {
        let server = PartyServer(folder: WebPage.folder)
        server.report = { [weak self] in self?.phone?.call("network", $0) }
        server.reportDirectly = { [weak self] id, m in self?.tv?.call("receive", ["topic": "guest", "id": id, "m": m] as [String: Any]) }
        return server
    }()
    private lazy var deviceSearch = DeviceSearch { [weak self] in self?.phone?.call("devices", $0) }
    private lazy var partySearch = PartySearch { [weak self] in self?.phone?.call("rounds", $0) }

    /// Invitation from the QR code, in case that is what started the app
    private var invitation: [String: String]?

    // MARK: Messages from the pages

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let topic = body["topic"] as? String else { return }
        let text = { (key: String) in body[key] as? String ?? "" }
        let number = { (key: String) in (body[key] as? NSNumber)?.doubleValue }
        let isOn = body["isOn"] as? Bool ?? false

        switch topic {
        case "haptics": haptics.play(text("effect"), strength: CGFloat(number("strength") ?? 1))
        case "phoneSound": phoneSounds.play(game: text("game"), name: text("name"))
        case "sensor": switchSensor(isOn, raw: body["rawData"] as? Bool ?? false)
        case "sensorRest": restSensor(isOn)
        case "frameLog": FrameLog.append(text("line"))
        case "darkness": dimmer.dim(isOn, phone?.view.window?.windowScene?.screen)
        case "screenEdge": phone?.isInGame = isOn
        case "settings": if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        case "devices":
            if isOn { deviceSearch.start(); partySearch.start() } else { deviceSearch.stop(); partySearch.stop() }
        case "scan":
            phone?.scan(in: isOn ? CGRect(x: number("x") ?? 0, y: number("y") ?? 0, width: number("w") ?? 0, height: number("h") ?? 0) : nil)
        case let topic where server.handle(topic, body): break
        default:
            // Everything else is meant for the other page
            if topic == "hover", body["id"] is String { haptics.hit() }     // not via the phone page, so that it hits at exactly the right moment
            let isFromPhone = message.webView === phone?.view
            (isFromPhone ? tv : phone)?.call("receive", body)
        }
    }

    // MARK: What the TV wants to know

    func reportTv() {
        phone?.call("televisions", tv != nil)
        if tv == nil { switchSensor(false) }
    }

    /// The TV shows the battery of the phone at the top.
    @objc func reportBattery() {
        let device = UIDevice.current
        tv?.call("receive", ["topic": "battery", "level": device.batteryLevel,
                             "charging": device.batteryState == .charging || device.batteryState == .full] as [String: Any])
    }

    /// If the phone gets hot or is in low power mode, the TV draws more economically.
    func reportHeat() {
        let info = ProcessInfo.processInfo
        tv?.call("receive", ["topic": "heat", "heat": info.thermalState.rawValue, "lowPower": info.isLowPowerModeEnabled] as [String: Any])
    }

    /// The name of the AirPlay device, so that games can remember the delay of every TV. It stays on the phone.
    func reportTvName() {
        let output = AVAudioSession.sharedInstance().currentRoute.outputs.first { $0.portType == .airPlay || $0.portType == .HDMI }
        tv?.call("receive", ["topic": "tvName", "name": output?.portName ?? ""] as [String: Any])
    }

    func observeBatteryAndHeat() {
        NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.reportTvName() }
        }
        UIDevice.current.isBatteryMonitoringEnabled = true
        for name in [UIDevice.batteryLevelDidChangeNotification, UIDevice.batteryStateDidChangeNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(reportBattery), name: name, object: nil)
        }
        for name in [ProcessInfo.thermalStateDidChangeNotification, Notification.Name.NSProcessInfoPowerStateDidChange] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.reportHeat() }
            }
        }
    }

    // MARK: Life of the app

    /// When you leave the app or open the control center, your own brightness applies again.
    func appIsInFront(_ isInFront: Bool) { dimmer.appIsInFront(isInFront) }

    /// A freshly loaded phone page knows nothing about the dimming
    func phonePageLoaded() { dimmer.dim(false, nil) }

    /// Back from the background: the connections of the guests have to be built up again
    func returnFromBackground() {
        server.restart()
        deviceSearch.restart()
        partySearch.restart()
    }

    // MARK: Invitations

    /// konsole://mit?h=<address>&c=<code>, comes from the guest page in Safari. The phone page checks the values.
    func open(_ url: URL) {
        guard url.scheme == "konsole", url.host == "mit",
              let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else { return }
        invitation = Dictionary(items.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { first, _ in first })
        if phone?.shows(WebPage.phone) == true { redeemInvitation() } else { phone?.load() }
    }

    func redeemInvitation() {
        guard let invitation else { return }
        self.invitation = nil
        phone?.call("joinParty", ["h": invitation["h"] ?? "", "c": invitation["c"] ?? ""])
    }

    // MARK: Motion sensor

    private func restSensor(_ isResting: Bool) {
        guard motion.rest(isResting) else { return }
        haptics.keepReady(!isResting)
    }

    private func switchSensor(_ isOn: Bool, raw: Bool = false) {
        haptics.keepReady(isOn)
        if isOn { motion.start(raw: raw) } else { motion.stop() }
    }
}
