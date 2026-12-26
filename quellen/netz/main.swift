//  Zum Entwickeln am Mac: derselbe Server wie in der App, die Handyseite haengt sich im Browser ueber Port 8772 an.
//  Bauen und starten: quellen/netz/start.sh
import Foundation
import Network

setvbuf(stdout, nil, _IOLBF, 0)
let web = URL(fileURLWithPath: CommandLine.arguments[1])
var wirt: NWConnection?
func anWirt(_ m: [String: Any]) { guard let d = try? JSONSerialization.data(withJSONObject: m) else { return }; wirt?.send(content: d, contentContext: .init(identifier: "m", metadata: [NWProtocolWebSocket.Metadata(opcode: .text)]), isComplete: true, completion: .contentProcessed { _ in }) }
MainActor.assumeIsolated {
    let netz = Netz(ordner: web)
    netz.melde = { m in anWirt(m) }
    netz.direkt = { id, m in anWirt(["art": "direkt", "id": id, "m": m]) }
    let p = NWParameters.tcp; p.allowLocalEndpointReuse = true; p.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: 8772); let o = NWProtocolWebSocket.Options(); p.defaultProtocolStack.applicationProtocols.insert(o, at: 0)
    let l = try! NWListener(using: p)
    func hoere(_ c: NWConnection) { c.receiveMessage { d, _, _, f in MainActor.assumeIsolated {
        if f != nil || d == nil { return }
        if let m = (try? JSONSerialization.jsonObject(with: d!)) as? [String: Any], let art = m["art"] as? String { switch art { case "netz": netz.starte(); case "an": netz.sende(m["id"] as? String ?? "", m["m"] as? [String: Any] ?? [:]); case "gastok": netz.erlaube(m["id"] as? String ?? ""); case "trenne": netz.trenne(m["id"] as? String ?? ""); case "neustart": netz.neustart(); case "angebot": netz.biete(m["an"] as? Bool ?? false, name: m["name"] as? String ?? "", code: m["code"] as? String ?? ""); default: break } }
        hoere(c) } } }
    l.newConnectionHandler = { c in wirt = c; c.start(queue: .main); hoere(c) }
    l.start(queue: .main); print("bereit")
}
dispatchMain()
