//  Dims the phone while everybody looks at the TV. Afterwards the brightness from before applies again.

import UIKit

@MainActor
final class ScreenDimmer {
    private static let dark: CGFloat = 0.12

    private var shouldBeDark = false
    private weak var screen: UIScreen?
    private var brightnessBefore: CGFloat?
    private var fade: Timer?
    private var fadeTarget: CGFloat?

    func dim(_ isOn: Bool, _ screen: UIScreen?) {
        shouldBeDark = isOn
        if let screen { self.screen = screen }
        if isOn { goDark() } else { goBright() }
    }

    func appIsInFront(_ isInFront: Bool) {
        if !isInFront { goBright(immediately: true) } else if shouldBeDark { goDark() }
    }

    private func goDark() {
        guard brightnessBefore == nil, let screen, screen.brightness > Self.dark else { return }
        brightnessBefore = fadeTarget ?? screen.brightness     // if it is just getting bright again, the target counts
        startFade(to: Self.dark, duration: 0.6)
    }

    private func goBright(immediately: Bool = false) {
        guard let before = brightnessBefore else {
            if immediately { finishFade(at: nil) }
            return
        }
        brightnessBefore = nil
        if immediately { finishFade(at: before) } else { startFade(to: before, duration: 0.2) }
    }

    /// Brings a running fade to its end at once, it would not continue in the background.
    private func finishFade(at value: CGFloat?) {
        fade?.invalidate()
        fade = nil
        if let value = value ?? fadeTarget { screen?.brightness = value }
        fadeTarget = nil
    }

    private func startFade(to value: CGFloat, duration: Double) {
        fade?.invalidate()
        guard let screen else { return }
        fadeTarget = value
        let start = screen.brightness, steps = max(1, Int(duration * 30))
        var step = 0
        fade = Timer.scheduledTimer(withTimeInterval: 1.0 / 30, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                step += 1
                self.screen?.brightness = start + (value - start) * CGFloat(step) / CGFloat(steps)
                if step >= steps { self.finishFade(at: value) }
            }
        }
    }
}
