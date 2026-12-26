//  All vibrations of the console. A page asks for them by name: haptics('strong').
//  Deliberately without Core Haptics: that depends on the sound and breaks off as soon as it plays via AirPlay.

import UIKit

@MainActor
final class Haptics {
    /// Time in seconds after the start, and strength from 0 to 1
    private typealias Beat = (time: Double, strength: CGFloat)

    private let selection = UISelectionFeedbackGenerator()
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let rigid = UIImpactFeedbackGenerator(style: .rigid)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let soft = UIImpactFeedbackGenerator(style: .soft)
    private var wakeTimer: Timer?

    /// Keeps the motor awake while the phone is a remote control, otherwise the first hit would come late.
    func keepReady(_ isOn: Bool) {
        wakeTimer?.invalidate()
        wakeTimer = nil
        guard isOn else { return }
        prepare()
        wakeTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.prepare() }
        }
    }

    /// The pointer has reached a game: short and hard.
    func hit() {
        heavy.impactOccurred(intensity: 1)
        rigid.impactOccurred(intensity: 1)
        prepare()
    }

    func play(_ effect: String, strength: CGFloat) {
        let level = min(max(strength, 0.1), 1)
        switch effect {
        // Menu
        case "tick": selection.selectionChanged()
        case "jolt": light.impactOccurred(intensity: min(max(strength, 0), 1))
        case "strong": heavy.impactOccurred(intensity: 1)
        case "slice": hit()
        case "detent": hit(); after(0.07) { $0.hit() }
        case "nope": UINotificationFeedbackGenerator().notificationOccurred(.warning)
        case "upright": flight([(0, 0.3), (0.05, 0.4), (0.10, 0.5), (0.15, 0.65), (0.20, 0.8), (0.25, 1)], landing: [0.33, 0.40, 0.47, 0.54])     // swells, then the tiles land
        case "downward": flight([(0, 0.9), (0.06, 0.7), (0.12, 0.5), (0.18, 0.35)], landing: [0.32, 0.40])

        // Your own hit: the cleaner, the richer. While swinging you hardly feel single beats, hence short dense bursts.
        case "swingHit":
            heavy.impactOccurred(intensity: min(max(strength, 0.3), 1))
            rigid.impactOccurred(intensity: min(max(strength, 0.3), 1))
        case "perfect": burst([0, 0.016, 0.032, 0.05, 0.068], 1); after(0.17) { $0.heavy.impactOccurred(intensity: 0.7) }
        case "good": burst([0, 0.018, 0.036], max(0.8, strength))
        case "barely": burst([0, 0.02], 0.6, withRigid: false)
        case "poor": series([0, 0.05, 0.1, 0.15].map { ($0, 0.5) }, rigid)
        case "frameHit": series([0, 0.06, 0.12, 0.18, 0.24].map { ($0, 0.55) }, light)
        case "smashHit": burst(Array(stride(from: 0, to: 0.17, by: 0.017)), 1); series([(0.24, 0.8), (0.32, 0.5)], heavy)
        case "fireHit":     // force, then it crackles
            burst(Array(stride(from: 0, to: 0.2, by: 0.016)), 1)
            series([(0.25, 0.9), (0.30, 0.5), (0.34, 0.75), (0.40, 0.4), (0.45, 0.55), (0.53, 0.3)], rigid)
        case "afterPress": burst([0, 0.016, 0.032], min(max(strength, 0.6), 1), withRigid: false)

        // What happens in the picture, softer than your own hit
        case "distant": soft.impactOccurred(intensity: level)                                      // the other player hits
        case "thud": rigid.impactOccurred(intensity: level)                                        // the ball bounces
        case "current": light.impactOccurred(intensity: 0.7)                                       // the ring turns green
        case "closing": series([(0, 0.4), (0.05, 0.55), (0.10, 0.7), (0.15, 0.85), (0.20, 1)], soft)     // a fireball comes towards you
        case "impactAt": burst([0, 0.018, 0.036, 0.055], 1); series([(0.12, 0.8), (0.19, 0.6), (0.27, 0.42), (0.37, 0.25)], soft)
        case "arch": series(level < 0.5 ? [(0, 0.6)] : [(0, 0.6), (0.09, 0.8)], rigid)             // one arc, two arcs
        case "full":
            series([(0, 0.3), (0.04, 0.4), (0.08, 0.5), (0.12, 0.65), (0.16, 0.8)], rigid)
            after(0.24) { $0.hit() }
            after(0.31) { $0.hit() }
        case "empty": series([(0, 0.6), (0.08, 0.4), (0.17, 0.2)], soft)
        case "embers": series([(0, 0.35), (0.06, 0.5), (0.12, 0.3)], soft)                         // the racket burns
        case "netTouch": series([(0, 0.8), (0.05, 0.5), (0.10, 0.35), (0.15, 0.22)], soft)
        case "toss":     // the arm lifts, the hand lets go, the ball rises
            series([(0, 0.25), (0.12, 0.35), (0.24, 0.5)], soft)
            series([(0.33, 0.8), (0.53, 0.3), (0.72, 0.5)], light)
        case "breeze": series([(0, 0.45), (0.07, 0.25)], soft)
        case "heart": series([(0, 1), (0.15, 0.6)], soft)
        case "bomb": series([0, 0.05, 0.1, 0.16, 0.23, 0.31, 0.4].map { ($0, 1) }, heavy)

        // Points
        case "point": series([(0, 0.7), (0.11, 1)], rigid)
        case "muffled": series([(0, 0.7), (0.16, 0.4)], soft)
        case "cheering": series([(0, 0.7), (0.10, 0.7), (0.20, 0.85), (0.34, 1), (0.44, 1)], heavy)
        case "victory":
            series([(0, 0.8), (0.12, 0.8), (0.24, 0.8), (0.42, 1), (0.54, 1)], rigid)
            after(0.72) { $0.burst([0, 0.018, 0.036, 0.055, 0.075, 0.095], 1) }
        default: break
        }
    }

    // MARK: Building blocks

    private func prepare() {
        for generator in [rigid, heavy, soft, light] { generator.prepare() }
    }

    /// Single beats one after the other, each with its own strength.
    private func series(_ beats: [Beat], _ generator: UIImpactFeedbackGenerator) {
        for beat in beats {
            if beat.time == 0 { generator.impactOccurred(intensity: beat.strength) }
            else { after(beat.time) { _ in generator.impactOccurred(intensity: beat.strength) } }
        }
    }

    /// Beats so close together that they feel like one powerful push.
    private func burst(_ times: [Double], _ strength: CGFloat, withRigid: Bool = true) {
        let strength = min(strength, 1)
        if withRigid { rigid.impactOccurred(intensity: strength) }
        series(times.map { ($0, strength) }, heavy)
        prepare()
    }

    private func flight(_ beats: [Beat], landing: [Double]) {
        prepare()
        series(beats, light)
        series(landing.map { ($0, 0.9) }, rigid)
    }

    private func after(_ time: Double, _ action: @escaping @MainActor (Haptics) -> Void) {
        DispatchQueue.main.asyncAfter(deadline: .now() + time) { [weak self] in
            MainActor.assumeIsolated { if let self { action(self) } }
        }
    }
}
