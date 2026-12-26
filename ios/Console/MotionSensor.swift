//  Reads how the phone is held and moved, 100 times per second.

import CoreMotion

@MainActor
final class MotionSensor {
    private static let interval = 1.0 / 100
    private static let restingInterval = 0.25

    private let manager = CMMotionManager()
    /// Second value: raw. All motion data goes to the phone page of the game, otherwise the phone moves the pointer on the TV.
    private let report: (CMDeviceMotion, Bool) -> Void
    private var isRaw = false
    private var isResting = false

    init(report: @escaping (CMDeviceMotion, Bool) -> Void) { self.report = report }

    func start(raw: Bool) {
        isRaw = raw
        isResting = false
        guard manager.isDeviceMotionAvailable else { return }
        manager.deviceMotionUpdateInterval = Self.interval
        guard !manager.isDeviceMotionActive else { return }
        manager.startDeviceMotionUpdates(using: .xArbitraryZVertical, to: .main) { [weak self] data, _ in
            guard let data else { return }
            MainActor.assumeIsolated {
                guard let self, !self.isResting else { return }
                self.report(data, self.isRaw)
            }
        }
    }

    func stop() {
        isRaw = false
        isResting = false
        manager.stopDeviceMotionUpdates()
    }

    /// Pause: the sensor keeps running slowly, so the alignment with the TV is not lost, but reports nothing.
    /// Returns false if the sensor is off anyway.
    func rest(_ isResting: Bool) -> Bool {
        self.isResting = isResting
        guard manager.isDeviceMotionActive else { return false }
        manager.deviceMotionUpdateInterval = isResting ? Self.restingInterval : Self.interval
        return true
    }
}
