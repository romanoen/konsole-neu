//  Konsole: Das iPhone zeigt die Spielegalerie, der Fernseher (per AirPlay) die Vorschau zum gewaehlten Spiel.
//  Beide Bilder sind Webseiten aus dem Ordner Web. Diese Datei verbindet sie und steuert Vibration und Bewegungssensor bei.

import AVFoundation
import AudioToolbox
import CoreMotion
import Network
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = HandySzene.self
        return configuration
    }
}

/// Reicht Nachrichten zwischen Handy- und Fernsehseite weiter und steuert Vibration und Bewegungssensor bei.
@MainActor
final class Zentrale: NSObject, WKScriptMessageHandler {
    static let shared = Zentrale()
    weak var handy: Webseite?
    weak var fernseher: Webseite? { didSet { meldeFernseher() } }
    private let haptik = Haptik()
    private let nahton = Nahton()
    private let licht = Licht()
    private lazy var netz: Netz = {
        let netz = Netz(ordner: Bundle.main.bundleURL.appendingPathComponent("Web", isDirectory: true))
        netz.melde = { [weak self] in self?.handy?.rufe("netz", $0) }
        netz.direkt = { [weak self] id, m in self?.fernseher?.rufe("empfang", ["art": "gast", "id": id, "m": m] as [String: Any]) }
        return netz
    }()
    private lazy var suche = Geraetesuche { [weak self] in self?.handy?.rufe("geraete", $0) }
    private lazy var runden = Rundensuche { [weak self] in self?.handy?.rufe("runden", $0) }
    /// Einladung aus dem QR-Code, falls die App dadurch erst gestartet wurde
    private var einladung: [String: String]?
    private let bewegung = CMMotionManager()

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let art = body["art"] as? String else { return }
        switch art {
        case "haptik": haptik.spiele(body["stufe"] as? String ?? "", kraft: (body["kraft"] as? NSNumber)?.floatValue ?? 1)
        case "nahton": nahton.spiele(body["spiel"] as? String ?? "", body["name"] as? String ?? "")
        case "netz": netz.starte()
        case "netzan": netz.sende(body["id"] as? String ?? "", body["m"] as? [String: Any] ?? [:])
        case "gastok": netz.erlaube(body["id"] as? String ?? "")
        case "trenne": netz.trenne(body["id"] as? String ?? "")
        case "geraete": if body["an"] as? Bool ?? false { suche.starte(); runden.starte() } else { suche.beende(); runden.beende() }
        case "scan":
            let zahl = { (k: String) in CGFloat((body[k] as? NSNumber)?.doubleValue ?? 0) }
            handy?.scanne(body["an"] as? Bool ?? false ? CGRect(x: zahl("x"), y: zahl("y"), width: zahl("w"), height: zahl("h")) : nil)
        case "angebot": netz.biete(body["an"] as? Bool ?? false, name: body["name"] as? String ?? "", code: body["code"] as? String ?? "")
        case "einstellungen": if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        case "rand": handy?.imSpiel = body["an"] as? Bool ?? false
        case "dunkel": licht.dunkel(body["an"] as? Bool ?? false, handy?.view.window?.windowScene?.screen)
        case "sensorruht": lassSensorRuhen(body["an"] as? Bool ?? false)
        case "sensor": schalteSensor(body["an"] as? Bool ?? false, roh: body["roh"] as? Bool ?? false)
        default:
            let vomHandy = message.webView === handy?.view
            if art == "ueber", body["id"] is String { haptik.treffer() }     // ohne Umweg ueber die Handyseite, damit es genau im Moment schlaegt
            (vomHandy ? fernseher : handy)?.rufe("empfang", body)
        }
    }

    /// Der Fernseher zeigt oben den Akku des Handys.
    @objc func meldeAkku() {
        let geraet = UIDevice.current
        fernseher?.rufe("empfang", ["art": "akku", "stand": geraet.batteryLevel, "laedt": geraet.batteryState == .charging || geraet.batteryState == .full] as [String: Any])
    }

    /// Wird das Handy heiss oder ist der Stromsparmodus an, zeichnet der Fernseher sparsamer.
    func meldeWaerme() {
        let info = ProcessInfo.processInfo
        fernseher?.rufe("empfang", ["art": "waerme", "waerme": info.thermalState.rawValue, "sparmodus": info.isLowPowerModeEnabled] as [String: Any])
    }

    /// Verlaesst man die App oder oeffnet das Kontrollzentrum, gilt wieder die eigene Helligkeit.
    func appVorn(_ vorn: Bool) { licht.vorn(vorn) }
    /// Eine frisch geladene Handyseite weiss nichts mehr vom Abdunkeln
    func neueSeite() { licht.dunkel(false, nil) }

    /// Aus dem Hintergrund zurueck: Die Verbindungen der Gaeste muessen neu aufgebaut werden
    func wiederDa() { netz.neustart(); suche.neustart(); runden.neustart() }

    /// konsole://mit?h=<Adresse>&c=<Code>, kommt von der Gastseite in Safari. Geprueft werden die Angaben in handy.html.
    func oeffne(_ url: URL) {
        guard url.scheme == "konsole", url.host == "mit", let teile = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems else { return }
        einladung = Dictionary(teile.map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
        if handy?.zeigt("handy.html") == true { loeseEin() } else { handy?.lade() }
    }

    func loeseEin() {
        guard let e = einladung else { return }
        einladung = nil
        handy?.rufe("beitreten", ["h": e["h"] ?? "", "c": e["c"] ?? ""])
    }

    func beobachteAkku() {
        UIDevice.current.isBatteryMonitoringEnabled = true
        for name in [UIDevice.batteryLevelDidChangeNotification, UIDevice.batteryStateDidChangeNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(meldeAkku), name: name, object: nil)
        }
        for name in [ProcessInfo.thermalStateDidChangeNotification, Notification.Name.NSProcessInfoPowerStateDidChange] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in MainActor.assumeIsolated { self?.meldeWaerme() } }
        }
    }

    func meldeFernseher() {
        handy?.rufe("fernseher", fernseher != nil)
        if fernseher == nil { schalteSensor(false) }
    }

    /// roh: Alle Bewegungsdaten gehen an das Handy-Teil des Spiels, sonst steuert das Handy den Zeiger auf dem Fernseher.
    private var roh = false
    private var ruht = false
    private static let takt = 1.0 / 100

    /// Pause: Der Sensor laeuft langsam weiter, damit die Ausrichtung zum Fernseher erhalten bleibt, meldet aber nichts.
    private func lassSensorRuhen(_ an: Bool) {
        ruht = an
        guard bewegung.isDeviceMotionActive else { return }
        bewegung.deviceMotionUpdateInterval = an ? 0.25 : Self.takt
        haptik.halteBereit(!an)
    }

    private func schalteSensor(_ an: Bool, roh: Bool = false) {
        self.roh = roh
        ruht = false
        haptik.halteBereit(an)
        guard an else { return bewegung.stopDeviceMotionUpdates() }
        guard bewegung.isDeviceMotionAvailable else { return }
        bewegung.deviceMotionUpdateInterval = Self.takt
        guard !bewegung.isDeviceMotionActive else { return }
        bewegung.startDeviceMotionUpdates(using: .xArbitraryZVertical, to: .main) { [weak self] daten, _ in
            guard let daten else { return }
            MainActor.assumeIsolated {
                guard let self, !self.ruht else { return }
                if self.roh { self.handy?.bewegung(daten) } else { self.fernseher?.zeiger(daten) }
            }
        }
    }
}

/// Dunkelt das Handy ab, solange alle zum Fernseher schauen. Danach gilt wieder die Helligkeit, die vorher eingestellt war.
@MainActor
final class Licht {
    private static let dunkel: CGFloat = 0.12
    private var soll = false
    private weak var schirm: UIScreen?
    private var vorher: CGFloat?
    private var blende: Timer?

    func dunkel(_ an: Bool, _ schirm: UIScreen?) {
        soll = an
        if let schirm { self.schirm = schirm }
        if an { runter() } else { hoch() }
    }

    func vorn(_ vorn: Bool) {
        if !vorn { hoch(sofort: true) } else if soll { runter() }
    }

    private func runter() {
        guard vorher == nil, let schirm, schirm.brightness > Self.dunkel else { return }
        vorher = ziel ?? schirm.brightness     // wird es gerade erst wieder hell, zaehlt das Ziel
        fahre(auf: Self.dunkel, dauer: 0.6)
    }

    private func hoch(sofort: Bool = false) {
        guard let alt = vorher else {
            if sofort { beendeBlende(auf: nil) }
            return
        }
        vorher = nil
        if sofort { beendeBlende(auf: alt) } else { fahre(auf: alt, dauer: 0.2) }
    }

    private var ziel: CGFloat?
    /// Eine laufende Blende sofort ans Ende bringen, im Hintergrund liefe sie nicht weiter.
    private func beendeBlende(auf wert: CGFloat?) {
        blende?.invalidate()
        blende = nil
        if let wert = wert ?? ziel { schirm?.brightness = wert }
        ziel = nil
    }

    private func fahre(auf wert: CGFloat, dauer: Double) {
        blende?.invalidate()
        guard let schirm else { return }
        ziel = wert
        let start = schirm.brightness, schritte = max(1, Int(dauer * 30))
        var n = 0
        blende = Timer.scheduledTimer(withTimeInterval: 1.0 / 30, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                n += 1
                self.schirm?.brightness = start + (wert - start) * CGFloat(n) / CGFloat(schritte)
                if n >= schritte { self.beendeBlende(auf: wert) }
            }
        }
    }
}

/// Sucht Fernseher und Macs im WLAN, auf die sich der Bildschirm per AirPlay bringen laesst.
@MainActor
final class Geraetesuche {
    private let melde: ([String: Any]) -> Void
    private var sucher: NWBrowser?

    init(melde: @escaping ([String: Any]) -> Void) { self.melde = melde }

    func starte() {
        beende()
        let sucher = NWBrowser(for: .bonjourWithTXTRecord(type: "_airplay._tcp", domain: nil), using: .tcp)
        sucher.browseResultsChangedHandler = { [weak self] treffer, _ in
            MainActor.assumeIsolated { self?.melde(["liste": treffer.compactMap(Self.geraet)]) }
        }
        sucher.stateUpdateHandler = { [weak self] zustand in
            // Ohne die Erlaubnis fuer das lokale Netzwerk bleibt die Suche hier stehen
            if case .waiting(let fehler) = zustand, case .dns(let code) = fehler, code == -65570 {
                MainActor.assumeIsolated { self?.melde(["liste": [Any](), "verboten": true]) }
            }
        }
        sucher.start(queue: .main)
        self.sucher = sucher
    }

    func beende() {
        sucher?.cancel()
        sucher = nil
    }

    func neustart() { if sucher != nil { starte() } }

    /// Nur Geraete mit Bild: Lautsprecher melden sich genauso, ihnen fehlt aber Bit 7 (Bildschirm) in `features`.
    private static func geraet(_ treffer: NWBrowser.Result) -> [String: Any]? {
        guard case .service(let name, _, _, _) = treffer.endpoint else { return nil }
        var angaben: [String: String] = [:]
        if case .bonjour(let txt) = treffer.metadata { angaben = txt.dictionary }
        if let erstes = angaben["features"]?.split(separator: ",").first, let bits = UInt64(erstes.trimmingCharacters(in: .whitespaces).dropFirst(2), radix: 16), bits & 0x80 == 0 { return nil }
        return ["name": name, "art": angaben["model"]?.contains("Mac") == true ? "mac" : "tv"]
    }
}

/// Sucht Runden anderer Konsolen im selben WLAN, siehe `biete` in Netz.swift.
@MainActor
final class Rundensuche {
    private let melde: ([String: Any]) -> Void
    private var sucher: NWBrowser?

    init(melde: @escaping ([String: Any]) -> Void) { self.melde = melde }

    func starte() {
        beende()
        let sucher = NWBrowser(for: .bonjourWithTXTRecord(type: Netz.dienst, domain: nil), using: .tcp)
        sucher.browseResultsChangedHandler = { [weak self] treffer, _ in
            let liste = treffer.compactMap { t -> [String: String]? in
                guard case .bonjour(let txt) = t.metadata, let h = txt["h"], let c = txt["c"] else { return nil }
                return ["name": txt["n"] ?? "", "h": h, "c": c]
            }
            MainActor.assumeIsolated { self?.melde(["liste": liste]) }
        }
        sucher.start(queue: .main)
        self.sucher = sucher
    }

    func beende() {
        sucher?.cancel()
        sucher = nil
    }

    func neustart() { if sucher != nil { starte() } }
}

/// Kurze Toene aus dem Lautsprecher des Handys, waehrend der uebrige Ton per AirPlay am Fernseher laeuft.
/// Systemtoene gehen an der Umleitung vorbei. Dafuer spielt iOS nur einen zur Zeit, die Lautstaerke steckt in der Datei, und bei stummem Handy bleiben sie vermutlich aus.
@MainActor
final class Nahton {
    private var spiel = ""
    private var toene: [String: SystemSoundID] = [:]

    /// Laedt beim ersten Aufruf alle Toene aus Web/spiele/<spiel>/nah. Ohne Namen wird nur geladen, damit der erste Treffer nicht wartet.
    func spiele(_ spiel: String, _ name: String) {
        if spiel != self.spiel { lade(spiel) }
        if let ton = toene[name] { AudioServicesPlaySystemSoundWithCompletion(ton, nil) }
    }

    private func lade(_ spiel: String) {
        toene.values.forEach { AudioServicesDisposeSystemSoundID($0) }
        toene = [:]
        self.spiel = spiel
        for datei in Bundle.main.urls(forResourcesWithExtension: "wav", subdirectory: "Web/spiele/\(spiel)/nah") ?? [] {
            var ton: SystemSoundID = 0
            guard AudioServicesCreateSystemSoundID(datei as CFURL, &ton) == noErr else { continue }
            toene[datei.deletingPathExtension().lastPathComponent] = ton
        }
    }
}

/// Vibrationen der Bedienung. Bewusst ohne Core Haptics: Das haengt am Ton und bricht ab, sobald der ueber AirPlay laeuft.
@MainActor
final class Haptik {
    private let tippen = UISelectionFeedbackGenerator()
    private let leicht = UIImpactFeedbackGenerator(style: .light)
    private let hart = UIImpactFeedbackGenerator(style: .rigid)
    private let schwer = UIImpactFeedbackGenerator(style: .heavy)
    private let weich = UIImpactFeedbackGenerator(style: .soft)
    private var wach: Timer?

    /// Haelt den Motor im Fernbedienungsmodus wach, sonst kaeme der erste Schlag verspaetet.
    func halteBereit(_ an: Bool) {
        wach?.invalidate()
        wach = nil
        guard an else { return }
        bereite()
        wach = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.bereite() }
        }
    }

    private func bereite() {
        hart.prepare()
        schwer.prepare()
        weich.prepare()
        leicht.prepare()
    }

    private func grad(_ kraft: Float) -> CGFloat { CGFloat(min(max(kraft, 0.1), 1)) }

    /// Einzelne Schlaege nacheinander, jeder mit eigener Staerke.
    private func reihe(_ schlaege: [(Double, CGFloat)], _ womit: UIImpactFeedbackGenerator) {
        for (zeit, staerke) in schlaege { if zeit == 0 { womit.impactOccurred(intensity: staerke) } else { nach(zeit) { _ in womit.impactOccurred(intensity: staerke) } } }
    }

    /// Der Zeiger ist auf ein Spiel gekommen: kurz und hart.
    func treffer() {
        schwer.impactOccurred(intensity: 1)
        hart.impactOccurred(intensity: 1)
        bereite()
    }

    func spiele(_ stufe: String, kraft: Float) {
        switch stufe {
        case "tick": tippen.selectionChanged()
        case "ruck": leicht.impactOccurred(intensity: CGFloat(min(max(kraft, 0), 1)))
        case "stark": schwer.impactOccurred(intensity: 1)
        case "schnitt": treffer()
        case "rast": treffer(); nach(0.07) { $0.treffer() }
        case "schlag": schwer.impactOccurred(intensity: CGFloat(min(max(kraft, 0.3), 1))); hart.impactOccurred(intensity: CGFloat(min(max(kraft, 0.3), 1)))
        // Tennis: Je sauberer getroffen, desto satter. Beim Schwingen spuert man Einzelschlaege kaum, deshalb kurze dichte Folgen.
        case "perfekt": salve([0, 0.016, 0.032, 0.05, 0.068], 1, hart: true); nach(0.17) { $0.schwer.impactOccurred(intensity: 0.7) }
        case "gut": salve([0, 0.018, 0.036], CGFloat(max(0.8, kraft)), hart: true)
        case "knapp": salve([0, 0.02], 0.6, hart: false)
        case "schlecht": for zeit in [0, 0.05, 0.1, 0.15] { nach(zeit) { $0.hart.impactOccurred(intensity: 0.5) } }
        case "rahmen": for zeit in [0, 0.06, 0.12, 0.18, 0.24] { nach(zeit) { $0.leicht.impactOccurred(intensity: 0.55) } }
        case "schmetter": salve(stride(from: 0, to: 0.17, by: 0.017).map { $0 }, 1, hart: true); for (zeit, staerke) in [(0.24, 0.8), (0.32, 0.5)] as [(Double, CGFloat)] { nach(zeit) { $0.schwer.impactOccurred(intensity: staerke) } }
        case "feuer": salve(stride(from: 0, to: 0.2, by: 0.016).map { $0 }, 1, hart: true); for (zeit, staerke) in [(0.25, 0.9), (0.30, 0.5), (0.34, 0.75), (0.40, 0.4), (0.45, 0.55), (0.53, 0.3)] as [(Double, CGFloat)] { nach(zeit) { $0.hart.impactOccurred(intensity: staerke) } }     // Wucht, dann knistert es nach
        // Tennis: was im Bild passiert, leiser als der eigene Treffer
        case "fern": weich.impactOccurred(intensity: grad(kraft))                                   // der andere schlaegt
        case "aufprall": hart.impactOccurred(intensity: grad(kraft))                                // der Ball springt auf
        case "jetzt": leicht.impactOccurred(intensity: 0.7)                                         // der Ring wird gruen
        case "heran": reihe([(0, 0.4), (0.05, 0.55), (0.10, 0.7), (0.15, 0.85), (0.20, 1)], weich)  // ein Feuerball kommt auf dich zu
        case "einschlag": salve([0, 0.018, 0.036, 0.055], 1, hart: true); reihe([(0.12, 0.8), (0.19, 0.6), (0.27, 0.42), (0.37, 0.25)], weich)
        case "bogen": reihe(kraft < 0.5 ? [(0, 0.6)] : [(0, 0.6), (0.09, 0.8)], hart)               // ein Bogen, zwei Boegen
        case "voll": reihe([(0, 0.3), (0.04, 0.4), (0.08, 0.5), (0.12, 0.65), (0.16, 0.8)], hart); nach(0.24) { $0.treffer() }; nach(0.31) { $0.treffer() }
        case "leer": reihe([(0, 0.6), (0.08, 0.4), (0.17, 0.2)], weich)
        case "glut": reihe([(0, 0.35), (0.06, 0.5), (0.12, 0.3)], weich)                            // der Schlaeger brennt
        case "netz": reihe([(0, 0.8), (0.05, 0.5), (0.10, 0.35), (0.15, 0.22)], weich)
        case "wurf": reihe([(0, 0.25), (0.12, 0.35), (0.24, 0.5)], weich); nach(0.33) { $0.leicht.impactOccurred(intensity: 0.8) }; reihe([(0.53, 0.3), (0.72, 0.5)], leicht)   // Arm hebt an, Hand laesst los, der Ball steigt
        case "luft": reihe([(0, 0.45), (0.07, 0.25)], weich)
        case "herz": weich.impactOccurred(intensity: 1); nach(0.15) { $0.weich.impactOccurred(intensity: 0.6) }
        case "punkt": reihe([(0, 0.7), (0.11, 1)], hart)
        case "dumpf": reihe([(0, 0.7), (0.16, 0.4)], weich)
        case "jubel": reihe([(0, 0.7), (0.10, 0.7), (0.20, 0.85), (0.34, 1), (0.44, 1)], schwer)
        case "sieg": reihe([(0, 0.8), (0.12, 0.8), (0.24, 0.8), (0.42, 1), (0.54, 1)], hart); nach(0.72) { $0.salve([0, 0.018, 0.036, 0.055, 0.075, 0.095], 1, hart: true) }
        case "nachdruck": salve([0, 0.016, 0.032], CGFloat(min(max(kraft, 0.6), 1)), hart: false)
        case "bombe": for zeit in [0, 0.05, 0.1, 0.16, 0.23, 0.31, 0.4] { nach(zeit) { $0.schwer.impactOccurred(intensity: 1) } }
        case "nein": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        case "hoch": folge([(0, 0.3), (0.05, 0.4), (0.10, 0.5), (0.15, 0.65), (0.20, 0.8), (0.25, 1)], landung: [0.33, 0.40, 0.47, 0.54])     // schwillt an, dann landen die Kacheln
        case "runter": folge([(0, 0.9), (0.06, 0.7), (0.12, 0.5), (0.18, 0.35)], landung: [0.32, 0.40])
        default: break
        }
    }

    /// Dicht aufeinander folgende Schlaege, fuehlen sich wie ein einziger kraeftiger Stoss an.
    private func salve(_ zeiten: [Double], _ staerke: CGFloat, hart mitHart: Bool) {
        let staerke = min(staerke, 1)
        if mitHart { hart.impactOccurred(intensity: staerke) }
        for zeit in zeiten { if zeit == 0 { schwer.impactOccurred(intensity: staerke) } else { nach(zeit) { $0.schwer.impactOccurred(intensity: staerke) } } }
        bereite()
    }

    private func folge(_ flug: [(Double, CGFloat)], landung: [Double]) {
        bereite()
        for (zeit, kraft) in flug { nach(zeit) { $0.leicht.impactOccurred(intensity: kraft) } }
        for zeit in landung { nach(zeit) { $0.hart.impactOccurred(intensity: 0.9) } }
    }

    private func nach(_ zeit: Double, _ tu: @escaping @MainActor (Haptik) -> Void) {
        DispatchQueue.main.asyncAfter(deadline: .now() + zeit) { [weak self] in MainActor.assumeIsolated { if let self { tu(self) } } }
    }
}

/// Kamerabild, das QR-Codes liest. Liegt als Fenster ueber der Handyseite.
final class Scanner: UIView, AVCaptureMetadataOutputObjectsDelegate {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
    private let aufnahme = AVCaptureSession()
    private let schlange = DispatchQueue(label: "scanner")
    private let gelesen: (String) -> Void

    /// nil, wenn es keine Kamera gibt
    init?(gelesen: @escaping (String) -> Void) {
        self.gelesen = gelesen
        super.init(frame: .zero)
        let ausgabe = AVCaptureMetadataOutput()
        guard let geraet = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back), let eingabe = try? AVCaptureDeviceInput(device: geraet),
              aufnahme.canAddInput(eingabe), aufnahme.canAddOutput(ausgabe) else { return nil }
        aufnahme.addInput(eingabe)
        aufnahme.addOutput(ausgabe)
        ausgabe.setMetadataObjectsDelegate(self, queue: .main)
        ausgabe.metadataObjectTypes = [.qr]
        // Der Fernseher steht ein paar Meter weg, etwas Zoom hilft beim Lesen
        if (try? geraet.lockForConfiguration()) != nil { geraet.videoZoomFactor = min(1.6, geraet.activeFormat.videoMaxZoomFactor); geraet.unlockForConfiguration() }
        let bild = layer as? AVCaptureVideoPreviewLayer
        bild?.session = aufnahme
        bild?.videoGravity = .resizeAspectFill
        layer.cornerRadius = 34
        layer.cornerCurve = .continuous
        clipsToBounds = true
        isUserInteractionEnabled = false
    }

    required init?(coder: NSCoder) { fatalError("nicht vorgesehen") }

    func starte() { let a = aufnahme; schlange.async { a.startRunning() } }
    func beende() { let a = aufnahme; schlange.async { a.stopRunning() } }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput objekte: [AVMetadataObject], from connection: AVCaptureConnection) {
        if let text = (objekte.first as? AVMetadataMachineReadableCodeObject)?.stringValue { gelesen(text) }
    }
}

/// Zeigt eine Seite aus dem Ordner Web bildschirmfuellend an.
final class Webseite: UIViewController, WKNavigationDelegate {
    private let datei: String
    private let fertig: () -> Void
    private var geladen = false
    private lazy var web: WKWebView = {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(Zentrale.shared, name: "konsole")
        return WKWebView(frame: .zero, configuration: config)
    }()

    init(datei: String, fertig: @escaping () -> Void) {
        self.datei = datei
        self.fertig = fertig
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("nicht vorgesehen") }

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
        lade()
    }

    private var scanner: Scanner?
    private var fenster: CGRect?

    /// Zeigt die Kamera an dieser Stelle der Seite, nil schliesst sie.
    func scanne(_ rahmen: CGRect?) {
        fenster = rahmen
        guard let rahmen else {
            guard let alt = scanner else { return }
            scanner = nil
            alt.beende()
            UIView.animate(withDuration: 0.15, animations: { alt.alpha = 0 }, completion: { _ in alt.removeFromSuperview() })
            return
        }
        if let scanner { scanner.frame = rahmen; return }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: break
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] _ in DispatchQueue.main.async { if let self, let f = self.fenster { self.scanne(f) } } }
            return
        default: return rufe("kamera", "verboten")
        }
        guard let neu = Scanner(gelesen: { [weak self] in self?.rufe("code", $0) }) else { return rufe("kamera", "fehlt") }
        rufe("kamera", "")
        neu.frame = rahmen
        neu.alpha = 0
        web.addSubview(neu)
        neu.starte()
        scanner = neu
        UIView.animate(withDuration: 0.35, delay: 0.15) { neu.alpha = 1 }
    }

    /// Ist diese Seite fertig geladen?
    func zeigt(_ name: String) -> Bool { geladen && web.url?.lastPathComponent == name }

    func lade() {
        geladen = false
        scanne(nil)
        let ordner = Bundle.main.bundleURL.appendingPathComponent("Web", isDirectory: true)
        web.loadFileURL(ordner.appendingPathComponent(datei), allowingReadAccessTo: ordner)
    }

    /// Ruft eine Funktion der Seite mit einem Wert auf.
    func rufe(_ funktion: String, _ wert: Any) {
        guard geladen else { return }
        web.callAsyncJavaScript("window[funktion](wert)", arguments: ["funktion": funktion, "wert": wert], in: nil, in: .page)
    }

    /// Wohin die Oberkante des Handys zeigt. Kommt bis zu 100-mal pro Sekunde, deshalb auf dem kurzen Weg.
    func zeiger(_ daten: CMDeviceMotion) {
        guard geladen else { return }
        let m = daten.attitude.rotationMatrix, w = daten.rotationRate
        let voraus = 0.03     // rechnet die Drehung etwas voraus, um die Verzoegerung von AirPlay teilweise auszugleichen
        let x = m.m21 + (m.m31 * w.x - m.m11 * w.z) * voraus
        let y = m.m22 + (m.m32 * w.x - m.m12 * w.z) * voraus
        let z = m.m23 + (m.m33 * w.x - m.m13 * w.z) * voraus
        web.evaluateJavaScript("zeiger([\(x),\(y),\(z)],\(daten.timestamp * 1000))", completionHandler: nil)
    }

    /// Achsen des Handys im Raum, Drehung, Beschleunigung ohne Schwerkraft, Zeit. Fuer Spiele, die Schwuenge selbst auswerten.
    func bewegung(_ daten: CMDeviceMotion) {
        guard geladen else { return }
        let m = daten.attitude.rotationMatrix, w = daten.rotationRate, a = daten.userAcceleration
        let zahlen = [m.m11, m.m12, m.m13, m.m21, m.m22, m.m23, m.m31, m.m32, m.m33, w.x, w.y, w.z, a.x, a.y, a.z, daten.timestamp]
        web.evaluateJavaScript("bewegung(\(zahlen))", completionHandler: nil)
    }

    /// Im Spiel zieht man oben fuer die Pause. Dort soll nicht beim ersten Zug die Mitteilungszentrale kommen.
    /// Sonst bleibt der obere Rand frei, denn ueber das Kontrollzentrum verbindet man den Fernseher.
    var imSpiel = false { didSet { if imSpiel != oldValue { setNeedsUpdateOfScreenEdgesDeferringSystemGestures() } } }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { imSpiel ? [.top, .bottom] : .bottom }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        geladen = true
        scanne(nil)
        if Zentrale.shared.handy === self { Zentrale.shared.neueSeite() }
        fertig()
    }

    // iOS beendet Webseiten bei Speichermangel. Dann neu laden, statt eine leere Flaeche zu zeigen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { lade() }
}

/// Bildschirm des iPhones.
final class HandySzene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let seite = Webseite(datei: "handy.html") { Zentrale.shared.meldeFernseher(); if Zentrale.shared.handy?.zeigt("handy.html") == true { Zentrale.shared.loeseEin() } }
        Zentrale.shared.handy = seite
        if let url = connectionOptions.urlContexts.first?.url { Zentrale.shared.oeffne(url) }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = seite
        window.makeKeyAndVisible()
        self.window = window
        UIApplication.shared.isIdleTimerDisabled = true
        Zentrale.shared.beobachteAkku()
        // Bedienklaenge auch bei stummgeschaltetem Handy, ohne laufende Musik zu unterbrechen
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)

        // Seit iOS 27 bekommt eine App den Fernseher nur, wenn sie ihn so anmeldet. Sonst spiegelt AirPlay das Handy.
        let fernseher = UISceneConfiguration()
        fernseher.delegateClass = FernsehSzene.self
        anmeldung = seite.registerSceneAccessory(.externalNonInteractive(sceneConfiguration: fernseher))
    }

    func scene(_ scene: UIScene, openURLContexts kontexte: Set<UIOpenURLContext>) { if let url = kontexte.first?.url { Zentrale.shared.oeffne(url) } }

    private var anmeldung: UISceneAccessoryRegistration?
    private var warWeg = false

    /// Auch nach dem Schliessen des Kontrollzentrums
    func sceneDidBecomeActive(_ scene: UIScene) { Zentrale.shared.appVorn(true); Zentrale.shared.handy?.rufe("zurueck", true) }
    func sceneWillResignActive(_ scene: UIScene) { Zentrale.shared.appVorn(false) }
    func sceneDidEnterBackground(_ scene: UIScene) { warWeg = true }
    func sceneWillEnterForeground(_ scene: UIScene) {
        if warWeg { Zentrale.shared.wiederDa() }
        warWeg = false
    }
}

/// Bildschirm des Fernsehers. iOS ruft das auf, sobald AirPlay verbunden ist.
final class FernsehSzene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let seite = Webseite(datei: "tv.html") { Zentrale.shared.meldeFernseher(); Zentrale.shared.meldeAkku(); Zentrale.shared.meldeWaerme() }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = seite
        window.isHidden = false
        self.window = window
        Zentrale.shared.fernseher = seite
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        window = nil
        Zentrale.shared.fernseher = nil
    }
}
