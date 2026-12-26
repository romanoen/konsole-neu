//  Short sounds from the speaker of the phone, while all other sound plays on the TV via AirPlay.
//  System sounds bypass the redirection. In return iOS plays only one at a time, the volume is part of the file,
//  and they probably stay silent when the phone is muted.

import AudioToolbox
import Foundation

@MainActor
final class PhoneSounds {
    private var game = ""
    private var sounds: [String: SystemSoundID] = [:]

    /// The first call loads all sounds from Web/games/<game>/phone-sounds.
    /// Without a name it only loads, so that the first hit does not have to wait.
    func play(game: String, name: String) {
        if game != self.game { load(game) }
        if let sound = sounds[name] { AudioServicesPlaySystemSoundWithCompletion(sound, nil) }
    }

    private func load(_ game: String) {
        sounds.values.forEach { AudioServicesDisposeSystemSoundID($0) }
        sounds = [:]
        self.game = game
        for file in Bundle.main.urls(forResourcesWithExtension: "wav", subdirectory: "Web/games/\(game)/phone-sounds") ?? [] {
            var sound: SystemSoundID = 0
            guard AudioServicesCreateSystemSoundID(file as CFURL, &sound) == noErr else { continue }
            sounds[file.deletingPathExtension().lastPathComponent] = sound
        }
    }
}
