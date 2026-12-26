//  For developing on the Mac: the same server as in the app. The phone page in the browser connects through port 8772.
//  Build and start: npm run dev

import Foundation
import Network

setvbuf(stdout, nil, _IOLBF, 0)
let web = URL(fileURLWithPath: CommandLine.arguments[1])
var host: NWConnection?

func sendToHost(_ m: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: m) else { return }
    let context = NWConnection.ContentContext(identifier: "m", metadata: [NWProtocolWebSocket.Metadata(opcode: .text)])
    host?.send(content: data, contentContext: context, isComplete: true, completion: .contentProcessed { _ in })
}

MainActor.assumeIsolated {
    let server = PartyServer(folder: web)
    server.report = { sendToHost($0) }
    server.reportDirectly = { id, m in sendToHost(["topic": "direct", "id": id, "m": m]) }

    func listen(to connection: NWConnection) {
        connection.receiveMessage { data, _, _, error in
            MainActor.assumeIsolated {
                guard error == nil, let data else { return }
                if let m = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any], let topic = m["topic"] as? String {
                    if topic == "restart" { server.restart() } else { _ = server.handle(topic, m) }
                }
                listen(to: connection)
            }
        }
    }

    let parameters = NWParameters.tcp
    parameters.allowLocalEndpointReuse = true
    parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: 8772)
    parameters.defaultProtocolStack.applicationProtocols.insert(NWProtocolWebSocket.Options(), at: 0)
    let listener = try! NWListener(using: parameters)
    listener.newConnectionHandler = { connection in
        host = connection
        connection.start(queue: .main)
        listen(to: connection)
    }
    listener.start(queue: .main)
    print("ready")
}
dispatchMain()
