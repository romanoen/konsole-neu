//  The screen of the iPhone.

import AVFoundation
import UIKit

final class PhoneScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var tvRegistration: UISceneAccessoryRegistration?
    private var wasInBackground = false

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let hub = MessageHub.shared
        let page = WebPage(file: WebPage.phone) {
            hub.reportTv()
            if hub.phone?.shows(WebPage.phone) == true { hub.redeemInvitation() }
        }
        hub.phone = page
        if let url = connectionOptions.urlContexts.first?.url { hub.open(url) }

        let window = UIWindow(windowScene: scene)
        window.rootViewController = page
        window.makeKeyAndVisible()
        self.window = window

        UIApplication.shared.isIdleTimerDisabled = true
        hub.observeBatteryAndHeat()
        // Interface sounds even when the phone is muted, without interrupting music that is playing
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: .mixWithOthers)

        // Since iOS 27 an app only gets the TV if it registers for it like this. Otherwise AirPlay mirrors the phone.
        let tv = UISceneConfiguration()
        tv.delegateClass = TvScene.self
        tvRegistration = page.registerSceneAccessory(.externalNonInteractive(sceneConfiguration: tv))
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        if let url = contexts.first?.url { MessageHub.shared.open(url) }
    }

    /// Also called after the control center closes
    func sceneDidBecomeActive(_ scene: UIScene) {
        MessageHub.shared.appIsInFront(true)
        MessageHub.shared.phone?.call("comeBack", true)
    }

    func sceneWillResignActive(_ scene: UIScene) { MessageHub.shared.appIsInFront(false) }

    func sceneDidEnterBackground(_ scene: UIScene) { wasInBackground = true }

    func sceneWillEnterForeground(_ scene: UIScene) {
        if wasInBackground { MessageHub.shared.returnFromBackground() }
        wasInBackground = false
    }
}
