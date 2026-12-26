//  The iPhone shows the games, the TV (via AirPlay) shows the picture that belongs to them.
//  Both pictures are web pages from the folder Web, built from src/ with `npm run build`.
//  MessageHub connects the two pages, everything else in this folder is something a web page cannot do itself.

import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: session.role)
        configuration.delegateClass = PhoneScene.self
        return configuration
    }
}
