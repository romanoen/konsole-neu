//  Looks for parties of other consoles in the same wifi, see `offer` in PartyServer.swift.

import Foundation
import Network

@MainActor
final class PartySearch {
    private let report: ([String: Any]) -> Void
    private var browser: NWBrowser?

    init(report: @escaping ([String: Any]) -> Void) { self.report = report }

    func start() {
        stop()
        let browser = NWBrowser(for: .bonjourWithTXTRecord(type: PartyServer.serviceType, domain: nil), using: .tcp)
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            let list = results.compactMap { result -> [String: String]? in
                guard case .bonjour(let record) = result.metadata, let host = record["h"], let code = record["c"] else { return nil }
                return ["name": record["n"] ?? "", "h": host, "c": code]
            }
            MainActor.assumeIsolated { self?.report(["list": list]) }
        }
        browser.start(queue: .main)
        self.browser = browser
    }

    func stop() {
        browser?.cancel()
        browser = nil
    }

    func restart() { if browser != nil { start() } }
}
