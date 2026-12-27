//  The screen of the TV. iOS calls this as soon as AirPlay is connected.

import UIKit

final class TvScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let hub = MessageHub.shared
        let page = WebPage(file: WebPage.tv) {
            hub.reportTv()
            hub.reportBattery()
            hub.reportHeat()
            hub.reportTvName()
        }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = page
        window.isHidden = false
        self.window = window
        hub.tv = page
    }

    func sceneDidDisconnect(_ scene: UIScene) {
        window = nil
        MessageHub.shared.tv = nil
    }
}
