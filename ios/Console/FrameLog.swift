//  Keeps how smoothly the games ran in Documents/frame-log.txt, so it can be read on the Mac afterwards.
//  Nothing is sent anywhere, and the file never gets larger than 200 KB.

import Foundation

enum FrameLog {
    private static let file = URL.documentsDirectory.appending(path: "frame-log.txt")
    private static let maximumSize = 200_000

    static func append(_ line: String) {
        let heat = ProcessInfo.processInfo.thermalState.rawValue
        var text = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
        if text.utf8.count > maximumSize { text = String(text.suffix(maximumSize / 2)) }
        text += "\(Date.now.formatted(.iso8601)) heat \(heat), \(line)\n"
        try? text.write(to: file, atomically: true, encoding: .utf8)
    }
}
