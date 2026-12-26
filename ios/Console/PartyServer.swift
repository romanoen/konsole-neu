//  The iPhone itself is the server for friends in the same wifi.
//  One part delivers the guest page from the folder Web, the other keeps a WebSocket connection to every guest.
//  It only runs while the app is open, and nothing leaves the wifi.
//  tools/dev-server uses this file as well, so friends can also be tried out on the Mac.

import Foundation
import Network

@MainActor
final class PartyServer {
    nonisolated static let serviceType = "_handykonsole._tcp"
    private static let maximumGuests = 12
    private static let contentTypes = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "png": "image/png", "jpg": "image/jpeg"]

    /// Message to the phone page, which decides everything: ready, failed, here, gone, from
    var report: ([String: Any]) -> Void = { _ in }
    /// Fast input (finger, pointer) goes to the TV without a detour
    var reportDirectly: (String, [String: Any]) -> Void = { _, _ in }

    private let folder: URL
    private let ports: (pages: UInt16, sockets: UInt16)
    private var pageListener: NWListener?
    private var socketListener: NWListener?
    private var isRunning = false
    private var guests: [String: NWConnection] = [:]
    private var admitted: Set<String> = []
    private var guestCount = 0
    private var currentOffer: (name: String, code: String)?

    init(folder: URL, ports: (pages: UInt16, sockets: UInt16) = (8770, 8771)) {
        self.folder = folder.standardizedFileURL
        self.ports = ports
    }

    /// Messages of the phone page that are meant for the server. Returns false for all others.
    func handle(_ topic: String, _ body: [String: Any]) -> Bool {
        let id = body["id"] as? String ?? ""
        switch topic {
        case "network": start()
        case "sendToGuest": send(body["m"] as? [String: Any] ?? [:], to: id)
        case "admitGuest": admit(id)
        case "dropGuest": drop(id)
        case "offer": offer(body["isOn"] as? Bool ?? false, name: body["name"] as? String ?? "", code: body["code"] as? String ?? "")
        default: return false
        }
        return true
    }

    // MARK: Starting and stopping

    func start() {
        if isRunning { return reportAddress() }
        do {
            let tcp = NWParameters.tcp
            tcp.allowLocalEndpointReuse = true
            let pages = try NWListener(using: tcp, on: NWEndpoint.Port(rawValue: ports.pages)!)
            pages.newConnectionHandler = { [weak self] connection in MainActor.assumeIsolated { self?.serve(connection) } }

            let webSocket = NWParameters.tcp
            webSocket.allowLocalEndpointReuse = true
            let options = NWProtocolWebSocket.Options()
            options.autoReplyPing = true
            options.maximumMessageSize = 64_000
            webSocket.defaultProtocolStack.applicationProtocols.insert(options, at: 0)
            let sockets = try NWListener(using: webSocket, on: NWEndpoint.Port(rawValue: ports.sockets)!)
            sockets.newConnectionHandler = { [weak self] connection in MainActor.assumeIsolated { self?.greet(connection) } }

            for listener in [pages, sockets] {
                listener.stateUpdateHandler = { [weak self] state in
                    MainActor.assumeIsolated {
                        if case .failed(let error) = state { self?.fail(error) }
                    }
                }
                listener.start(queue: .main)
            }
            pageListener = pages
            socketListener = sockets
            isRunning = true
            publishOffer()
            reportAddress()
        } catch { fail(error) }
    }

    /// iOS closes the connections while the app is in the background. Then build everything up again, the guests reconnect by themselves.
    func restart() {
        guard isRunning else { return }
        stop()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in MainActor.assumeIsolated { self?.start() } }
    }

    func stop() {
        pageListener?.cancel()
        socketListener?.cancel()
        pageListener = nil
        socketListener = nil
        for (id, connection) in guests {
            connection.cancel()
            report(["topic": "gone", "id": id])
        }
        guests = [:]
        admitted = []
        isRunning = false
    }

    private func fail(_ error: Error) {
        stop()
        report(["topic": "failed", "text": "\(error)"])
    }

    private func reportAddress() {
        guard let address = Self.wifiAddress() else { return report(["topic": "failed", "text": "wifi"]) }
        report(["topic": "ready", "url": "http://\(address):\(ports.pages)"])
    }

    /// Own address in the wifi or in the personal hotspot
    private static func wifiAddress() -> String? {
        var list: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&list) == 0 else { return nil }
        defer { freeifaddrs(list) }
        var found: [String: String] = [:]
        for pointer in sequence(first: list, next: { $0?.pointee.ifa_next }) {
            guard let interface = pointer?.pointee, let address = interface.ifa_addr, address.pointee.sa_family == UInt8(AF_INET) else { continue }
            var name = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(address, socklen_t(address.pointee.sa_len), &name, socklen_t(name.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            found[String(cString: interface.ifa_name)] = String(cString: name)
        }
        return found["en0"] ?? found["bridge100"] ?? found["en1"]
    }

    // MARK: Being found by other consoles

    /// While the QR code is open, other consoles in the wifi find this party without it. What is shared is the same as in the QR code.
    private func offer(_ isOn: Bool, name: String, code: String) {
        currentOffer = isOn ? (String(name.prefix(12)), code) : nil
        publishOffer()
    }

    private func publishOffer() {
        guard let pageListener else { return }
        guard let currentOffer, let address = Self.wifiAddress() else { pageListener.service = nil; return }
        let record = NWTXTRecord(["n": currentOffer.name, "h": address, "c": currentOffer.code])
        pageListener.service = NWListener.Service(name: "Konsole \(currentOffer.code)", type: Self.serviceType, txtRecord: record)
    }

    // MARK: Guests

    private func greet(_ connection: NWConnection) {
        guard guests.count < Self.maximumGuests else { return connection.cancel() }
        guestCount += 1
        let id = "g\(guestCount)"
        guests[id] = connection
        connection.stateUpdateHandler = { [weak self] state in
            MainActor.assumeIsolated {
                switch state {
                case .failed, .cancelled: self?.sayGoodbye(id)
                default: break
                }
            }
        }
        connection.start(queue: .main)
        report(["topic": "here", "id": id])
        listen(to: connection, id)
    }

    private func sayGoodbye(_ id: String) {
        guard let connection = guests.removeValue(forKey: id) else { return }
        admitted.remove(id)
        connection.cancel()
        report(["topic": "gone", "id": id])
    }

    private func listen(to connection: NWConnection, _ id: String) {
        connection.receiveMessage { [weak self] data, context, _, error in
            MainActor.assumeIsolated {
                guard let self, self.guests[id] === connection else { return }
                let metadata = context?.protocolMetadata(definition: NWProtocolWebSocket.definition) as? NWProtocolWebSocket.Metadata
                if error != nil || metadata?.opcode == .close || (data == nil && metadata == nil) { return self.sayGoodbye(id) }
                if let data, metadata?.opcode == .text, let m = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] {
                    if m["directly"] == nil { self.report(["topic": "from", "id": id, "m": m]) }
                    else if self.admitted.contains(id) { self.reportDirectly(id, m) }
                }
                self.listen(to: connection, id)
            }
        }
    }

    /// Only after the right code a guest may take part in controlling
    private func admit(_ id: String) { if guests[id] != nil { admitted.insert(id) } }

    /// "*" reaches all admitted guests
    private func send(_ m: [String: Any], to id: String) {
        guard let data = try? JSONSerialization.data(withJSONObject: m) else { return }
        for (guest, connection) in guests where guest == id || (id == "*" && admitted.contains(guest)) {
            let context = NWConnection.ContentContext(identifier: "m", metadata: [NWProtocolWebSocket.Metadata(opcode: .text)])
            connection.send(content: data, contentContext: context, isComplete: true, completion: .contentProcessed { _ in })
        }
    }

    /// A moment later, so that a last message still arrives
    private func drop(_ id: String) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in MainActor.assumeIsolated { self?.sayGoodbye(id) } }
    }

    // MARK: Delivering pages

    private func serve(_ connection: NWConnection) {
        connection.start(queue: .main)
        readRequest(connection, Data())
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { connection.cancel() }
    }

    private func readRequest(_ connection: NWConnection, _ received: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { [weak self] data, _, isComplete, error in
            MainActor.assumeIsolated {
                guard let self, let data, error == nil else { return connection.cancel() }
                let all = received + data
                if let end = all.range(of: Data("\r\n\r\n".utf8)) {
                    self.answer(connection, String(decoding: all[..<end.lowerBound], as: UTF8.self))
                } else if isComplete || all.count > 16_000 { connection.cancel() } else { self.readRequest(connection, all) }
            }
        }
    }

    private func answer(_ connection: NWConnection, _ request: String) {
        let parts = request.split(separator: "\r\n").first?.split(separator: " ") ?? []
        var status = "200 OK", content = Data(), type = "text/plain"
        let path = parts.count > 1 ? String(parts[1].prefix { $0 != "?" }).removingPercentEncoding ?? "" : ""
        let file = folder.appendingPathComponent(path == "/" ? "guest.html" : String(path.dropFirst())).standardizedFileURL
        // Only files below Web, only known types
        if parts.first != "GET" { status = "405 Method Not Allowed" }
        else if file.path.hasPrefix(folder.path + "/"), let known = Self.contentTypes[file.pathExtension], let data = try? Data(contentsOf: file) {
            content = data
            type = known
        } else { status = "404 Not Found" }
        let header = [
            "HTTP/1.1 \(status)", "Content-Type: \(type)", "Content-Length: \(content.count)", "Cache-Control: no-cache",
            "Connection: close", "X-Content-Type-Options: nosniff", "\r\n",
        ].joined(separator: "\r\n")
        connection.send(content: Data(header.utf8) + content, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { connection.cancel() }
        })
    }
}
