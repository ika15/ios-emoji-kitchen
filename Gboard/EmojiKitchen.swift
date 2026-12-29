//
//  EmojiKitchen.swift
//  Gboard
//  krisub@
//

import Foundation

/// Metadata decoded from one `EmojiData/<codepoint>.json` resource.
///
/// A file can contain combinations in either direction. The orientation fields
/// on each `EmojiCombination` are therefore authoritative; the dictionary key
/// only identifies the other emoji in the pair.
struct EmojiData: Codable, Sendable {
    let category: String?
    let keywords: [String]?
    let emoji: String?
    let emojiCodepoint: String?
    let combinations: [String: [EmojiCombination]]
}

/// One image candidate for a pair of base emojis.
struct EmojiCombination: Codable, Sendable {
    let gStaticUrl: String
    let isLatest: Bool
    let leftEmoji: String?
    let rightEmoji: String?
    let leftEmojiCodepoint: String?
    let rightEmojiCodepoint: String?
}

/// A combination with its actual left/right orientation and a usable image URL.
struct ResolvedEmojiCombination: Sendable {
    let leftEmoji: String
    let rightEmoji: String
    let imageUrl: URL
    let leftCodepoint: String
    let rightCodepoint: String
}

/// Shared access to the bundled emoji metadata and combination URLs.
///
/// Both Xcode targets use this type, but each target has its own bundle and
/// runtime state. Metadata is loaded from `EmojiData` resources, not from a
/// network service.
final class EmojiKitchen: @unchecked Sendable {
    static let shared = EmojiKitchen()

    private init() {}

    /// Converts an emoji to the lowercase, hyphen-separated codepoint format
    /// used by the JSON resource names and combination dictionary keys.
    func toCodepoint(emoji: String) -> String {
        emoji.unicodeScalars.map { String(format: "%x", $0.value) }.joined(separator: "-")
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

    /// Compares codepoints without the emoji presentation variation selector.
    /// This lets `263a` and `263a-fe0f` refer to the same metadata entry.
    func normalizedCodepoint(_ codepoint: String) -> String {
        codepoint
            .split(separator: "-", omittingEmptySubsequences: true)
            .map { String($0) }
            .filter { $0.lowercased() != "fe0f" }
            .joined(separator: "-")
            .lowercased()
    }

    /// Returns the metadata for an emoji, or `nil` when its resource is missing
    /// or cannot be decoded.
    func getCombinations(for emoji: String) -> EmojiData? {
        guard !emoji.isEmpty else { return nil }
        return loadDataFor(codepoint: toCodepoint(emoji: emoji))?.0
    }

    /// Finds the latest image URL for a left/right pair.
    func getCombinationUrl(left: String, right: String) -> String? {
        getLatestCombination(left: left, right: right)?.imageUrl.absoluteString
    }

    /// Resolves a pair using the orientation stored in the metadata.
    ///
    /// Both the left and right resource are searched because a pair can be
    /// stored in either emoji's JSON file. No reversed pair is invented.
    func getLatestCombination(left: String, right: String) -> ResolvedEmojiCombination? {
        guard !left.isEmpty, !right.isEmpty else { return nil }

        let leftCode = toCodepoint(emoji: left)
        let rightCode = toCodepoint(emoji: right)
        let normalizedLeft = normalizedCodepoint(leftCode)
        let normalizedRight = normalizedCodepoint(rightCode)

        for code in [leftCode, rightCode] {
            guard let data = loadDataFor(codepoint: code)?.0 else { continue }
            if let match = latestCombination(
                in: data,
                leftCode: normalizedLeft,
                rightCode: normalizedRight
            ) {
                return match
            }
        }
        return nil
    }

    /// Returns all latest combinations for which `emoji` is the actual left
    /// operand in the supplied metadata file.
    func latestCombinations(forLeft emoji: String, in data: EmojiData) -> [ResolvedEmojiCombination] {
        let targetLeft = normalizedCodepoint(toCodepoint(emoji: emoji))
        var result: [ResolvedEmojiCombination] = []
        var seenPairs = Set<String>()

        for (key, combinations) in data.combinations {
            for combination in combinations where combination.isLatest {
                guard let resolved = resolveCombination(data: data, key: key, combination: combination) else {
                    continue
                }
                guard normalizedCodepoint(resolved.leftCodepoint) == targetLeft else { continue }

                let identity = "\(targetLeft)|\(normalizedCodepoint(resolved.rightCodepoint))"
                if seenPairs.insert(identity).inserted {
                    result.append(resolved)
                }
            }
        }

        return result.sorted { $0.rightCodepoint < $1.rightCodepoint }
    }

    /// Convenience version of `latestCombinations(forLeft:in:)`.
    func latestCombinations(forLeft emoji: String) -> [ResolvedEmojiCombination] {
        guard let data = getCombinations(for: emoji) else { return [] }
        return latestCombinations(forLeft: emoji, in: data)
    }

    /// Converts a metadata entry to its actual left/right representation.
    /// The fallbacks keep decoding compatible with older metadata files.
    func resolveCombination(
        data: EmojiData,
        key: String,
        combination: EmojiCombination
    ) -> ResolvedEmojiCombination? {
        let leftCodepoint = combination.leftEmojiCodepoint
            ?? combination.leftEmoji.map { toCodepoint(emoji: $0) }
            ?? data.emojiCodepoint
            ?? key
        let rightCodepoint = combination.rightEmojiCodepoint
            ?? combination.rightEmoji.map { toCodepoint(emoji: $0) }
            ?? key

        guard let leftEmoji = combination.leftEmoji ?? emoji(from: leftCodepoint),
              let rightEmoji = combination.rightEmoji ?? emoji(from: rightCodepoint),
              !leftEmoji.isEmpty,
              !rightEmoji.isEmpty,
              let imageUrl = URL(string: combination.gStaticUrl) else {
            return nil
        }

        return ResolvedEmojiCombination(
            leftEmoji: leftEmoji,
            rightEmoji: rightEmoji,
            imageUrl: imageUrl,
            leftCodepoint: leftCodepoint,
            rightCodepoint: rightCodepoint
        )
    }

    // MARK: - Resource loading

    private func latestCombination(
        in data: EmojiData,
        leftCode: String,
        rightCode: String
    ) -> ResolvedEmojiCombination? {
        for (key, combinations) in data.combinations {
            for combination in combinations where combination.isLatest {
                guard let resolved = resolveCombination(data: data, key: key, combination: combination) else {
                    continue
                }
                if normalizedCodepoint(resolved.leftCodepoint) == leftCode,
                   normalizedCodepoint(resolved.rightCodepoint) == rightCode {
                    return resolved
                }
            }
        }
        return nil
    }

    private func loadDataFor(codepoint: String) -> (EmojiData, String)? {
        let bundles = [Bundle.main, Bundle(for: EmojiKitchen.self)]

        for candidate in resourceCandidates(for: codepoint) {
            for bundle in bundles {
                let resourceURL = bundle.url(
                    forResource: candidate,
                    withExtension: "json",
                    subdirectory: "EmojiData"
                ) ?? bundle.url(forResource: candidate, withExtension: "json")
                guard let url = resourceURL else { continue }

                if let data = try? Data(contentsOf: url),
                   let emojiData = try? JSONDecoder().decode(EmojiData.self, from: data) {
                    return (emojiData, candidate)
                }
            }
        }
        return nil
    }

    /// Includes exact, normalized, and common FE0F resource spellings. The
    /// extra variants are lookups only; they never create a combination.
    private func resourceCandidates(for codepoint: String) -> [String] {
        var candidates: [String] = []

        func append(_ value: String) {
            let candidate = value.lowercased()
            guard !candidate.isEmpty, !candidates.contains(candidate) else { return }
            candidates.append(candidate)
        }

        append(codepoint)
        let components = codepoint
            .split(separator: "-", omittingEmptySubsequences: true)
            .map { String($0) }
            .filter { $0.lowercased() != "fe0f" }
        append(components.joined(separator: "-"))
        append(toggleFe0f(code: codepoint))

        // Some metadata stores FE0F in the middle of a ZWJ sequence. Try the
        // common one-selector spellings as well as the exact resource name.
        for index in components.indices {
            var variant = components
            variant.insert("fe0f", at: index + 1)
            append(variant.joined(separator: "-"))
        }
        return candidates
    }

    private func toggleFe0f(code: String) -> String {
        if code.hasSuffix("-fe0f") {
            return code.replacingOccurrences(of: "-fe0f", with: "")
        } else {
            return code + "-fe0f"
        }
    }
}
