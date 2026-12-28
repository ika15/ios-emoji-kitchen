//
//  EmojiKitchen.swift
//  Gboard
//  krisub@
//

import UIKit

/// Metadata decoded from one `EmojiData/<codepoint>.json` resource.
///
/// `combinations` is keyed by the right emoji's codepoint. Each value contains
/// one or more image candidates, and callers should prefer `isLatest`.
struct EmojiData: Codable {
    let category: String?
    let keywords: [String]?
    let combinations: [String: [EmojiCombination]]
}

/// One image candidate for a pair of base emojis.
struct EmojiCombination: Codable {
    let gStaticUrl: String
    let isLatest: Bool
}

/// Shared access to the bundled emoji metadata and combination URLs.
///
/// Both Xcode targets use this type, but each target has its own bundle and
/// runtime state. Metadata is loaded from `EmojiData` resources, not from a
/// network service.
class EmojiKitchen {
    static let shared = EmojiKitchen()
    
    /// Converts an emoji to the lowercase, hyphen-separated codepoint format
    /// used by the JSON resource names and combination dictionary keys.
    func toCodepoint(emoji: String) -> String {
        return emoji.unicodeScalars.map { String(format: "%x", $0.value) }.joined(separator: "-")
    }
    
    /// Converts a hyphen-separated codepoint back to an emoji string.
    /// Returns `nil` if any component is not a valid Unicode scalar.
    func emoji(from codepoint: String) -> String? {
        let parts = codepoint.split(separator: "-")
        var scalars: [UnicodeScalar] = []
        for part in parts {
            if let value = Int(part, radix: 16), let scalar = UnicodeScalar(value) {
                scalars.append(scalar)
            } else {
                return nil
            }
        }
        return String(String.UnicodeScalarView(scalars))
    }
    
    /// Returns the metadata for a left emoji, or `nil` when its resource is
    /// missing or cannot be decoded.
    func getCombinations(for emoji: String) -> EmojiData? {
        let code = toCodepoint(emoji: emoji)
        return loadDataFor(codepoint: code)?.0
    }
    
    /// Finds the latest image URL for a left/right pair.
    ///
    /// Looks up the right codepoint directly and then tries its `FE0F`
    /// variation-selector variant. Returns `nil` when no usable entry exists.
    func getCombinationUrl(left: String, right: String) -> String? {
        let leftCode = toCodepoint(emoji: left)
        let rightCode = toCodepoint(emoji: right)
        
        guard let (data, _) = loadDataFor(codepoint: leftCode) else {
            return nil
        }

        if let combos = data.combinations[rightCode] {
            return combos.first(where: { $0.isLatest })?.gStaticUrl
        }

        let altRightCode = toggleFe0f(code: rightCode)
        if let combos = data.combinations[altRightCode] {
            return combos.first(where: { $0.isLatest })?.gStaticUrl
        }
        
        return nil
    }
    
    /// Loads and decodes a bundled JSON resource, trying the codepoint and its
    /// `FE0F` variant. The returned string is the resource name that matched.
    private func loadDataFor(codepoint: String) -> (EmojiData, String)? {
        let candidates = [codepoint, toggleFe0f(code: codepoint)]
        
        for candidate in candidates {
            if let url = Bundle.main.url(forResource: candidate, withExtension: "json", subdirectory: "EmojiData") {
                if let data = try? Data(contentsOf: url),
                   let emojiData = try? JSONDecoder().decode(EmojiData.self, from: data) {
                    return (emojiData, candidate)
                }
            }
        }
        return nil
    }
    
    /// Adds or removes the `FE0F` variation selector used by some emoji
    /// metadata resources.
    private func toggleFe0f(code: String) -> String {
        if code.hasSuffix("-fe0f") {
            return code.replacingOccurrences(of: "-fe0f", with: "")
        } else {
            return code + "-fe0f"
        }
    }
}
