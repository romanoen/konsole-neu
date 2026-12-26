//  Netz: Das iPhone ist selbst der Server fuer Freunde im selben WLAN.
//  Ein Teil liefert die Gastseite aus dem Ordner Web, der andere haelt zu jedem Gast eine WebSocket-Verbindung.
//  Es laeuft nur, solange die App offen ist, und nichts verlaesst das WLAN.

import Foundation
import Network

@MainActor
final class Netz {
    /// Nachricht an die Handyseite, die alles entscheidet: bereit, fehler, da, weg, von
    var melde: ([String: Any]) -> Void = { _ in }
    /// Schnelle Eingaben (Finger, Zeiger) gehen ohne Umweg an den Fernseher
    var direkt: (String, [String: Any]) -> Void = { _, _ in }

    private let ordner: URL
    private var seiten: NWListener?
    private var funk: NWListener?
    private var gaeste: [String: NWConnection] = [:]
    private var erlaubt: Set<String> = []
    private var nummer = 0
    private(set) var laeuft = false
    private var angebot: (name: String, code: String)?
    private let hafen: (seiten: UInt16, funk: UInt16)

    init(ordner: URL, hafen: (seiten: UInt16, funk: UInt16) = (8770, 8771)) {
        self.ordner = ordner.standardizedFileURL
        self.hafen = hafen
    }

    // MARK: Starten und beenden

    func starte() {
        if laeuft { return berichte() }
        do {
            let tcp = NWParameters.tcp
            tcp.allowLocalEndpointReuse = true
            let seiten = try NWListener(using: tcp, on: NWEndpoint.Port(rawValue: hafen.seiten)!)
            seiten.newConnectionHandler = { [weak self] c in MainActor.assumeIsolated { self?.bediene(c) } }
            let ws = NWParameters.tcp
            ws.allowLocalEndpointReuse = true
            let optionen = NWProtocolWebSocket.Options()
            optionen.autoReplyPing = true
            optionen.maximumMessageSize = 64_000
            ws.defaultProtocolStack.applicationProtocols.insert(optionen, at: 0)
            let funk = try NWListener(using: ws, on: NWEndpoint.Port(rawValue: hafen.funk)!)
            funk.newConnectionHandler = { [weak self] c in MainActor.assumeIsolated { self?.begruesse(c) } }
            for l in [seiten, funk] {
                l.stateUpdateHandler = { [weak self] zustand in
                    MainActor.assumeIsolated {
                        if case .failed(let fehler) = zustand { self?.beende(); self?.melde(["art": "fehler", "text": "\(fehler)"]) }
                    }
                }
                l.start(queue: .main)
            }
            self.seiten = seiten
            self.funk = funk
            laeuft = true
            zeigeAngebot()
            berichte()
        } catch {
            beende()
            melde(["art": "fehler", "text": "\(error)"])
        }
    }

    /// iOS schliesst die Leitungen, waehrend die App im Hintergrund ist. Danach frisch aufbauen, die Gaeste verbinden sich von selbst neu.
    func neustart() {
        guard laeuft else { return }
        beende()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in MainActor.assumeIsolated { self?.starte() } }
    }

    func beende() {
        seiten?.cancel(); funk?.cancel()
        seiten = nil; funk = nil
        for (id, c) in gaeste { c.cancel(); melde(["art": "weg", "id": id]) }
        gaeste = [:]; erlaubt = []
        laeuft = false
    }

    /// Solange der QR-Code offen ist, finden andere Konsolen im WLAN diese Runde auch ohne ihn. Geteilt wird dasselbe, was im QR-Code steht.
    func biete(_ an: Bool, name: String, code: String) {
        angebot = an ? (String(name.prefix(12)), code) : nil
        zeigeAngebot()
    }

    private func zeigeAngebot() {
        guard let seiten else { return }
        guard let angebot, let ip = Self.wlanAdresse() else { seiten.service = nil; return }
        seiten.service = NWListener.Service(name: "Konsole \(angebot.code)", type: Self.dienst, txtRecord: NWTXTRecord(["n": angebot.name, "h": ip, "c": angebot.code]))
    }
    nonisolated static let dienst = "_handykonsole._tcp"

    private func berichte() {
        guard let ip = Self.wlanAdresse() else { return melde(["art": "fehler", "text": "wlan"]) }
        melde(["art": "bereit", "url": "http://\(ip):\(hafen.seiten)"])
    }

    /// Eigene Adresse im WLAN oder im persoenlichen Hotspot
    static func wlanAdresse() -> String? {
        var liste: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&liste) == 0 else { return nil }
        defer { freeifaddrs(liste) }
        var funde: [String: String] = [:]
        for zeiger in sequence(first: liste, next: { $0?.pointee.ifa_next }) {
            guard let i = zeiger?.pointee, let adresse = i.ifa_addr, adresse.pointee.sa_family == UInt8(AF_INET) else { continue }
            var name = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(adresse, socklen_t(adresse.pointee.sa_len), &name, socklen_t(name.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            funde[String(cString: i.ifa_name)] = String(cString: name)
        }
        return funde["en0"] ?? funde["bridge100"] ?? funde["en1"]
    }

    // MARK: Gaeste

    private func begruesse(_ c: NWConnection) {
        guard gaeste.count < 12 else { return c.cancel() }
        nummer += 1
        let id = "g\(nummer)"
        gaeste[id] = c
        c.stateUpdateHandler = { [weak self] zustand in
            MainActor.assumeIsolated {
                switch zustand {
                case .failed, .cancelled: self?.verabschiede(id)
                default: break
                }
            }
        }
        c.start(queue: .main)
        melde(["art": "da", "id": id])
        hoere(c, id)
    }

    private func verabschiede(_ id: String) {
        guard let c = gaeste.removeValue(forKey: id) else { return }
        erlaubt.remove(id)
        c.cancel()
        melde(["art": "weg", "id": id])
    }

    private func hoere(_ c: NWConnection, _ id: String) {
        c.receiveMessage { [weak self] daten, kontext, _, fehler in
            MainActor.assumeIsolated {
                guard let self, self.gaeste[id] === c else { return }
                let meta = kontext?.protocolMetadata(definition: NWProtocolWebSocket.definition) as? NWProtocolWebSocket.Metadata
                if fehler != nil || meta?.opcode == .close || (daten == nil && meta == nil) { return self.verabschiede(id) }
                if let daten, meta?.opcode == .text, let m = (try? JSONSerialization.jsonObject(with: daten)) as? [String: Any] {
                    if m["direkt"] != nil { if self.erlaubt.contains(id) { self.direkt(id, m) } } else { self.melde(["art": "von", "id": id, "m": m]) }
                }
                self.hoere(c, id)
            }
        }
    }

    /// Erst nach dem richtigen Code darf ein Gast mitsteuern
    func erlaube(_ id: String) { if gaeste[id] != nil { erlaubt.insert(id) } }

    func sende(_ id: String, _ m: [String: Any]) {
        guard let daten = try? JSONSerialization.data(withJSONObject: m) else { return }
        for (wer, c) in gaeste where wer == id || (id == "*" && erlaubt.contains(wer)) {
            let kontext = NWConnection.ContentContext(identifier: "m", metadata: [NWProtocolWebSocket.Metadata(opcode: .text)])
            c.send(content: daten, contentContext: kontext, isComplete: true, completion: .contentProcessed { _ in })
        }
    }

    func trenne(_ id: String) { DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in MainActor.assumeIsolated { self?.verabschiede(id) } } }

    // MARK: Seiten ausliefern

    private static let typen = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "png": "image/png", "jpg": "image/jpeg"]

    private func bediene(_ c: NWConnection) {
        c.start(queue: .main)
        lies(c, Data())
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { c.cancel() }
    }

    private func lies(_ c: NWConnection, _ bisher: Data) {
        c.receive(minimumIncompleteLength: 1, maximumLength: 8192) { [weak self] daten, _, ende, fehler in
            MainActor.assumeIsolated {
                guard let self, let daten, fehler == nil else { return c.cancel() }
                let alles = bisher + daten
                if let kopf = alles.range(of: Data("\r\n\r\n".utf8)) {
                    self.antworte(c, String(decoding: alles[..<kopf.lowerBound], as: UTF8.self))
                } else if ende || alles.count > 16_000 { c.cancel() } else { self.lies(c, alles) }
            }
        }
    }

    private func antworte(_ c: NWConnection, _ kopf: String) {
        let teile = kopf.split(separator: "\r\n").first?.split(separator: " ") ?? []
        var code = "200 OK", inhalt = Data(), typ = "text/plain"
        let pfad = teile.count > 1 ? String(teile[1].prefix { $0 != "?" }).removingPercentEncoding ?? "" : ""
        let datei = ordner.appendingPathComponent(pfad == "/" ? "gast.html" : String(pfad.dropFirst())).standardizedFileURL
        // Nur Dateien unterhalb von Web, nur bekannte Arten
        if teile.first != "GET" { code = "405 Method Not Allowed" }
        else if datei.path.hasPrefix(ordner.path + "/"), let t = Self.typen[datei.pathExtension], let d = try? Data(contentsOf: datei) { inhalt = d; typ = t }
        else { code = "404 Not Found" }
        let zeilen = "HTTP/1.1 \(code)\r\nContent-Type: \(typ)\r\nContent-Length: \(inhalt.count)\r\nCache-Control: no-cache\r\nConnection: close\r\nX-Content-Type-Options: nosniff\r\n\r\n"
        c.send(content: Data(zeilen.utf8) + inhalt, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { c.cancel() }
        })
    }
}
