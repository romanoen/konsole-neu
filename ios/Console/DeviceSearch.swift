//  Looks for TVs and Macs in the wifi that can show the screen via AirPlay.

import Foundation
import Network

@MainActor
final class DeviceSearch {
    /// iOS stops the search with this error if the local network permission is missing
    private nonisolated static let permissionMissing: DNSServiceErrorType = -65570

    private let report: ([String: Any]) -> Void
    private var browser: NWBrowser?

    init(report: @escaping ([String: Any]) -> Void) { self.report = report }

    func start() {
        stop()
        let browser = NWBrowser(for: .bonjourWithTXTRecord(type: "_airplay._tcp", domain: nil), using: .tcp)
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            MainActor.assumeIsolated { self?.report(["list": results.compactMap(Self.device)]) }
        }
        browser.stateUpdateHandler = { [weak self] state in
            if case .waiting(let error) = state, case .dns(let code) = error, code == Self.permissionMissing {
                MainActor.assumeIsolated { self?.report(["list": [Any](), "forbidden": true]) }
            }
        }
        browser.start(queue: .main)
        self.browser = browser
    }

    func stop() {
        browser?.cancel()
        browser = nil
    }

    func restart() { if browser != nil { start() } }

    /// Only devices with a picture: speakers show up in the same way, but bit 7 (screen) is missing in their `features`.
    private static func device(_ result: NWBrowser.Result) -> [String: Any]? {
        guard case .service(let name, _, _, _) = result.endpoint else { return nil }
        var details: [String: String] = [:]
        if case .bonjour(let record) = result.metadata { details = record.dictionary }
        if let first = details["features"]?.split(separator: ",").first,
           let bits = UInt64(first.trimmingCharacters(in: .whitespaces).dropFirst(2), radix: 16), bits & 0x80 == 0 { return nil }
        return ["name": name, "kind": details["model"]?.contains("Mac") == true ? "mac" : "tv"]
    }
}
