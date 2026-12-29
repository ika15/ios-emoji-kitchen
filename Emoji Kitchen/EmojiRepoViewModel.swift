//
//  EmojiRepoViewModel.swift
//  Emoji Kitchen
//  krisub@
//

import SwiftUI

#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

// Coordinates the standalone app's state and user actions.
//
// The view model reads emoji metadata through `EmojiKitchen`, keeps the
// current equation, and owns the app-only recents and favorites. The keyboard
// extension has its own state and does not use this view model.

/// The three pages displayed by the app's bottom tab view.
enum BottomPageState: Sendable {
    case allMixed
    case basePicker
    case specificMixed
}

/// A displayable combination and the two base emojis that produced it.
struct MixedEmojiItem: Identifiable, Sendable {
    let id = UUID()
    let leftBase: String
    let rightBase: String
    let imageUrl: URL

    /// Normalized identities avoid duplicates caused only by FE0F spelling.
    var leftKey: String {
        let kitchen = EmojiKitchen.shared
        return kitchen.normalizedCodepoint(kitchen.toCodepoint(emoji: leftBase))
    }

    var rightKey: String {
        let kitchen = EmojiKitchen.shared
        return kitchen.normalizedCodepoint(kitchen.toCodepoint(emoji: rightBase))
    }

    /// Stable identity for a given ordered pair of base emojis.
    var pairKey: String { "\(leftKey)|\(rightKey)" }
}

/// A named group of base emojis shown in the picker.
struct EmojiCategory: Identifiable, Sendable {
    let id = UUID()
    let name: String
    var emojis: [String]
}

private func displayCategory(for raw: String) -> String {
    if raw.contains("smiley") || raw.contains("emotion") || raw.contains("people") { return "Smileys and Emotions" }
    if raw.contains("animal") || raw.contains("nature") { return "Animals and Nature" }
    if raw.contains("food") || raw.contains("drink") { return "Food and Drink" }
    if raw.contains("travel") || raw.contains("place") { return "Travel and Places" }
    if raw.contains("activit") || raw.contains("event") { return "Activities and Events" }
    if raw.contains("object") { return "Objects" }
    if raw.contains("symbol") { return "Symbols" }
    return "Other"
}

/// Main-actor state and behavior for the standalone SwiftUI app.
///
/// Loading is performed away from the main actor and the published values are
/// assigned back on the main actor. Selection methods are synchronous because
/// metadata lookup is local; image downloading is handled by the UI or by the
/// clipboard task.
@MainActor
class EmojiRepositoryViewModel: ObservableObject {
    @Published var currentPage: BottomPageState = .allMixed

    @Published var allCombinations: [MixedEmojiItem] = []
    @Published var categorizedBaseEmojis: [EmojiCategory] = []
    @Published var specificCombinations: [MixedEmojiItem] = []
    @Published var isLoading = false

    @Published var selectedLeft: String = "😀"
    @Published var selectedRight: String = "☕️"
    @Published var selectedResultUrl: URL?

    /// Text used to filter the basic emoji tables (search mode).
    @Published var searchText: String = ""

    @Published var recentCombinations: [MixedEmojiItem] = []
    @Published var favoriteCombinations: [MixedEmojiItem] = []

    @Published var showToast: Bool = false
    @Published var toastMessage: String = ""

    /// Maximum number of recent creations we keep around.
    private let maxRecents = 40

    /// Set after the first load so we don't pollute recents with the default selection.
    private var didInitialLoad = false
    private var combinationsByLeft: [String: [MixedEmojiItem]] = [:]
    private var currentCombination: MixedEmojiItem?
    private var emojiKeywords: [String: [String]] = [:]

    private let recentsKey = "ek_recents_v1"
    private let favoritesKey = "ek_favorites_v1"

    private let categoryOrder: [String] = [
        "Smileys and Emotions",
        "Animals and Nature",
        "Food and Drink",
        "Travel and Places",
        "Activities and Events",
        "Objects",
        "Symbols",
        "Other"
    ]

    private var allBaseEmojis: [String] {
        return EmojiList.smileys +
               EmojiList.people +
               EmojiList.animals +
               EmojiList.food +
               EmojiList.travel +
               EmojiList.activities +
               EmojiList.objects +
               EmojiList.symbols +
               EmojiList.flags +
               EmojiList.other
    }

    /// Whether any part of the equation or canvas can be cleared.
    var hasEquation: Bool {
        !selectedLeft.isEmpty || !selectedRight.isEmpty || selectedResultUrl != nil
    }

    init() {
        loadRecents()
        loadFavorites()
        loadAllData()
    }

    // MARK: - Data loading

    /// Loads all base-emoji metadata and builds the app's grids off the main
    /// actor, then publishes the results on the main actor.
    func loadAllData() {
        isLoading = true
        let emojisToLoad = allBaseEmojis
        let categoryOrder = self.categoryOrder

        Task.detached(priority: .userInitiated) {
            var loadedItems: [MixedEmojiItem] = []
            var tempCategories: [String: [String]] = [:]
            var tempKeywords: [String: [String]] = [:]
            var seenPairs = Set<String>()
            let kitchen = EmojiKitchen.shared

            for baseEmoji in emojisToLoad {
                guard let data = kitchen.getCombinations(for: baseEmoji) else { continue }

                let rawCat = (data.category ?? "other").lowercased()
                let displayTitle = displayCategory(for: rawCat)
                tempCategories[displayTitle, default: []].append(baseEmoji)
                tempKeywords[baseEmoji] = data.keywords ?? []

                // Read every entry, then use its actual orientation. A pair
                // can be stored in either emoji's file, so filtering only the
                // current file's left operand would lose valid combinations.
                for (key, combinations) in data.combinations {
                    for combination in combinations where combination.isLatest {
                        guard let resolved = kitchen.resolveCombination(
                            data: data,
                            key: key,
                            combination: combination
                        ) else { continue }
                        let item = MixedEmojiItem(
                            leftBase: resolved.leftEmoji,
                            rightBase: resolved.rightEmoji,
                            imageUrl: resolved.imageUrl
                        )
                        guard seenPairs.insert(item.pairKey).inserted else { continue }
                        loadedItems.append(item)
                    }
                }
            }

            let finalCategories = tempCategories.map { key, value in
                EmojiCategory(name: key, emojis: value)
            }.sorted { cat1, cat2 in
                let index1 = categoryOrder.firstIndex(of: cat1.name) ?? 999
                let index2 = categoryOrder.firstIndex(of: cat2.name) ?? 999
                return index1 < index2
            }

            let items = loadedItems
            await MainActor.run {
                self.allCombinations = items
                self.combinationsByLeft = Dictionary(grouping: items, by: \.leftKey)
                self.categorizedBaseEmojis = finalCategories
                self.emojiKeywords = tempKeywords
                self.isLoading = false
                // Initial selection: do NOT record it as a recent yet.
                self.updateSelection(left: self.selectedLeft, right: self.selectedRight)
                self.didInitialLoad = true
            }
        }
    }

    // MARK: - Selection

    /// Updates the current equation and resolves the actual combination.
    /// Invalid pairs clear the result instead of showing two unrelated emojis.
    func updateSelection(left: String, right: String) {
        guard let resolved = EmojiKitchen.shared.getLatestCombination(left: left, right: right) else {
            selectedLeft = left
            selectedRight = right
            selectedResultUrl = nil
            currentCombination = nil
            updateSpecificCombinations(for: left)
            return
        }
        applySelection(item(from: resolved), shouldRecordRecent: didInitialLoad)
    }

    /// Returns only combinations whose actual left operand matches `key`.
    /// The global catalog is authoritative; the indexed copy is a fallback for
    /// callers that need to use it while the catalog is being rebuilt.
    private func candidatesForLeft(_ key: String) -> [MixedEmojiItem] {
        let catalog = allCombinations.filter { $0.leftKey == key }
        return catalog.isEmpty ? (combinationsByLeft[key] ?? []) : catalog
    }

    private func updateSpecificCombinations(for base: String) {
        guard !base.isEmpty else {
            specificCombinations = []
            return
        }
        specificCombinations = candidatesForLeft(normalizedKey(for: base))
    }

    /// Sets the equation from a previously created combination, preserving its
    /// saved image URL rather than doing a second, potentially different lookup.
    func selectCombination(_ item: MixedEmojiItem) {
        applySelection(item, shouldRecordRecent: true)
    }

    /// Called when a basic emoji is tapped from the picker. The selected emoji
    /// must be the actual left operand of a latest metadata combination.
    func selectBaseEmojiFromPicker(_ emoji: String) {
        let key = normalizedKey(for: emoji)
        // Never invent a reversed pair when metadata was stored by the other
        // operand; candidatesForLeft preserves the resolved orientation.
        let candidates = candidatesForLeft(key)
        let alternatives = candidates.count > 1 && currentCombination != nil
            ? candidates.filter { $0.pairKey != currentCombination?.pairKey }
            : candidates

        guard let validItem = (alternatives.isEmpty ? candidates : alternatives).randomElement(),
              validItem.leftKey == key else {
            presentToast(allCombinations.isEmpty
                ? "Las combinaciones todavía se están cargando"
                : "No hay combinaciones disponibles para este emoji")
            return
        }

        applySelection(validItem, shouldRecordRecent: true)
        withAnimation {
            currentPage = .specificMixed
        }
    }

    private func applySelection(_ item: MixedEmojiItem, shouldRecordRecent: Bool) {
        selectedLeft = item.leftBase
        selectedRight = item.rightBase
        selectedResultUrl = item.imageUrl
        currentCombination = item
        updateSpecificCombinations(for: item.leftBase)

        if shouldRecordRecent {
            recordRecent(item)
        }
    }

    private func item(from resolved: ResolvedEmojiCombination, imageUrl: URL? = nil) -> MixedEmojiItem {
        MixedEmojiItem(
            leftBase: resolved.leftEmoji,
            rightBase: resolved.rightEmoji,
            imageUrl: imageUrl ?? resolved.imageUrl
        )
    }

    private func normalizedKey(for emoji: String) -> String {
        let kitchen = EmojiKitchen.shared
        return kitchen.normalizedCodepoint(kitchen.toCodepoint(emoji: emoji))
    }

    // MARK: - Randomize

    /// Avoids returning the equation that is already on screen when another
    /// valid alternative exists. This matters for one-candidate left operands.
    private func randomItemExcludingCurrent(from items: [MixedEmojiItem]) -> MixedEmojiItem? {
        guard !items.isEmpty else { return nil }
        if items.count > 1, let current = currentCombination {
            let alternatives = items.filter { $0.pairKey != current.pairKey }
            if !alternatives.isEmpty { return alternatives.randomElement() }
        }
        return items.randomElement()
    }

    func randomizeAll() {
        guard let item = randomItemExcludingCurrent(from: allCombinations) else {
            presentToast("Las combinaciones todavía se están cargando")
            return
        }
        applySelection(item, shouldRecordRecent: true)
    }

    func randomizeLeftOnly() {
        let currentKey = normalizedKey(for: selectedLeft)
        let leftKeys = Set(allCombinations.map { $0.leftKey }).filter { $0 != currentKey }
        guard let newKey = leftKeys.randomElement() else {
            presentToast("No hay otras combinaciones disponibles")
            return
        }
        let candidates = candidatesForLeft(newKey)
        guard !candidates.isEmpty else {
            presentToast("No hay otras combinaciones disponibles")
            return
        }

        let rightKey = normalizedKey(for: selectedRight)
        let preservingRight = candidates.filter { $0.rightKey == rightKey }.randomElement()
        let item = preservingRight ?? candidates.randomElement()
        guard let validItem = item else { return }
        applySelection(validItem, shouldRecordRecent: true)
    }

    func randomizeRightOnly() {
        let key = normalizedKey(for: selectedLeft)
        let candidates = candidatesForLeft(key)
        guard let item = randomItemExcludingCurrent(from: candidates) else {
            presentToast("No hay combinaciones disponibles para este emoji")
            return
        }
        applySelection(item, shouldRecordRecent: true)
    }

    // MARK: - Clearing

    /// Clears just the left base emoji and invalidates the result.
    func clearLeft() {
        selectedLeft = ""
        selectedResultUrl = nil
        currentCombination = nil
        updateSpecificCombinations(for: "")
    }

    /// Clears just the right base emoji and invalidates the result.
    func clearRight() {
        selectedRight = ""
        selectedResultUrl = nil
        currentCombination = nil
        updateSpecificCombinations(for: selectedLeft)
    }

    /// Empties the central canvas: no base emojis and no merged image.
    func clearCanvas() {
        selectedLeft = ""
        selectedRight = ""
        selectedResultUrl = nil
        currentCombination = nil
        specificCombinations = []
    }

    // MARK: - Recents

    private func recordRecent(_ item: MixedEmojiItem) {
        recentCombinations.removeAll { $0.pairKey == item.pairKey }
        recentCombinations.insert(item, at: 0)
        if recentCombinations.count > maxRecents {
            recentCombinations = Array(recentCombinations.prefix(maxRecents))
        }
        saveRecents()
    }

    private func saveRecents() {
        let raw = recentCombinations.map { [$0.leftBase, $0.rightBase, $0.imageUrl.absoluteString] }
        UserDefaults.standard.set(raw, forKey: recentsKey)
    }

    private func loadRecents() {
        recentCombinations = savedItems(forKey: recentsKey)
    }

    // MARK: - Favorites

    func isFavorite(_ item: MixedEmojiItem) -> Bool {
        favoriteCombinations.contains { $0.pairKey == item.pairKey }
    }

    func toggleFavorite(_ item: MixedEmojiItem) {
        if let index = favoriteCombinations.firstIndex(where: { $0.pairKey == item.pairKey }) {
            favoriteCombinations.remove(at: index)
        } else {
            favoriteCombinations.insert(item, at: 0)
        }
        saveFavorites()
    }

    /// Toggles the favorite state of the current equation (if it has a result).
    func toggleFavoriteCurrent() {
        guard let url = selectedResultUrl else { return }
        let item = currentCombination ?? MixedEmojiItem(
            leftBase: selectedLeft,
            rightBase: selectedRight,
            imageUrl: url
        )
        toggleFavorite(item)
    }

    func isCurrentFavorite() -> Bool {
        guard let url = selectedResultUrl else { return false }
        let item = currentCombination ?? MixedEmojiItem(
            leftBase: selectedLeft,
            rightBase: selectedRight,
            imageUrl: url
        )
        return isFavorite(item)
    }

    private func saveFavorites() {
        let raw = favoriteCombinations.map { [$0.leftBase, $0.rightBase, $0.imageUrl.absoluteString] }
        UserDefaults.standard.set(raw, forKey: favoritesKey)
    }

    private func loadFavorites() {
        favoriteCombinations = savedItems(forKey: favoritesKey)
    }

    /// Reads both current and legacy saved entries. If an older entry had its
    /// operands reversed, recover it only when the reversed URL matches.
    private func savedItems(forKey key: String) -> [MixedEmojiItem] {
        guard let raw = UserDefaults.standard.array(forKey: key) else { return [] }
        return raw.compactMap { entry in
            guard let parts = entry as? [String],
                  parts.count == 3,
                  let url = URL(string: parts[2]) else { return nil }
            return validatedItem(left: parts[0], right: parts[1], url: url)
        }
    }

    private func validatedItem(left: String, right: String, url: URL) -> MixedEmojiItem? {
        let kitchen = EmojiKitchen.shared
        if let resolved = kitchen.getLatestCombination(left: left, right: right),
           resolved.imageUrl == url {
            return item(from: resolved, imageUrl: url)
        }

        if let reversed = kitchen.getLatestCombination(left: right, right: left),
           reversed.imageUrl == url {
            return item(from: reversed, imageUrl: url)
        }

        // The pair is still valid even if the metadata now points to a newer
        // image version; preserve the user's saved image in that case.
        if let resolved = kitchen.getLatestCombination(left: left, right: right) {
            return item(from: resolved, imageUrl: url)
        }
        return nil
    }

    // MARK: - Search

    /// Basic emoji tables filtered by the trimmed, case-insensitive search
    /// text. Matches the emoji, its metadata keywords, or its category name.
    var filteredCategorizedBaseEmojis: [EmojiCategory] {
        let query = normalizedSearchText(searchText)
        guard !query.isEmpty else { return categorizedBaseEmojis }

        return categorizedBaseEmojis.compactMap { category in
            let categoryMatches = normalizedSearchText(category.name).contains(query)
            let matches = category.emojis.filter { emoji in
                if categoryMatches || normalizedSearchText(emoji).contains(query) { return true }
                if let keywords = emojiKeywords[emoji] {
                    return keywords.contains { normalizedSearchText($0).contains(query) }
                }
                return false
            }
            return matches.isEmpty ? nil : EmojiCategory(name: category.name, emojis: matches)
        }
    }

    private func normalizedSearchText(_ text: String) -> String {
        text.trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            .replacingOccurrences(of: "_", with: " ")
    }

    // MARK: - Feedback and clipboard

    private func presentToast(_ message: String) {
        toastMessage = message
        showToast = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            self.showToast = false
        }
    }

    /// Writes decoded image data to the platform pasteboard. UIKit and AppKit
    /// are isolated so the same view model can be built for iOS and macOS.
    private func writeImageToPasteboard(data: Data) -> Bool {
        #if canImport(UIKit)
        guard let image = UIImage(data: data) else { return false }
        UIPasteboard.general.image = image
        return true
        #elseif canImport(AppKit)
        guard let image = NSImage(data: data) else { return false }
        _ = NSPasteboard.general.clearContents()
        return NSPasteboard.general.writeObjects([image])
        #else
        return false
        #endif
    }

    /// Downloads the current result and writes it to the general pasteboard.
    /// Network and image decoding failures leave the clipboard unchanged.
    func copyImageToClipboard() {
        guard let url = selectedResultUrl else { return }
        Task {
            do {
                let (data, _) = try await URLSession.shared.data(from: url)
                let copied = await MainActor.run {
                    self.writeImageToPasteboard(data: data)
                }
                await MainActor.run {
                    self.presentToast(copied ? "Copied to clipboard!" : "No se pudo copiar la imagen")
                }
            } catch {
                await MainActor.run {
                    self.presentToast("No se pudo copiar la imagen")
                }
            }
        }
    }
}
