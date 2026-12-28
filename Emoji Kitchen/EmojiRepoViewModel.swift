//
//  EmojiRepoViewModel.swift
//  Emoji Kitchen
//  krisub@
//

import SwiftUI

// Coordinates the standalone app's state and user actions.
//
// The view model reads emoji metadata through `EmojiKitchen`, keeps the
// current equation, and owns the app-only recents and favorites. The keyboard
// extension has its own state and does not use this view model.

/// The three pages displayed by the app's bottom tab view.
enum BottomPageState {
    case allMixed
    case basePicker
    case specificMixed
}

/// A displayable combination and the two base emojis that produced it.
struct MixedEmojiItem: Identifiable {
    let id = UUID()
    let leftBase: String
    let rightBase: String
    let imageUrl: URL

    /// Stable identity for a given pair of base emojis.
    var pairKey: String { "\(leftBase)|\(rightBase)" }
}

/// A named group of base emojis shown in the picker.
struct EmojiCategory: Identifiable {
    let id = UUID()
    let name: String
    var emojis: [String]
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
    private var currentAvailableRightEmojis: [String] = []
    private var emojiKeywords: [String: [String]] = []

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
        let emojisToLoad = self.allBaseEmojis

        Task.detached(priority: .userInitiated) {
            var loadedItems: [MixedEmojiItem] = []
            var tempCategories: [String: [String]] = [:]
            var tempKeywords: [String: [String]] = [:]

            let kitchen = await EmojiKitchen.shared

            for baseEmoji in emojisToLoad {
                if let data = await kitchen.getCombinations(for: baseEmoji) {

                    let rawCat = (data.category ?? "other").lowercased()
                    let displayTitle = await self.mapToDisplayCategory(rawCat)

                    if tempCategories[displayTitle] != nil {
                        tempCategories[displayTitle]?.append(baseEmoji)
                    } else {
                        tempCategories[displayTitle] = [baseEmoji]
                    }

                    tempKeywords[baseEmoji] = data.keywords ?? []

                    for (rightCodepoint, combos) in data.combinations {
                        if let validCombo = combos.first(where: { $0.isLatest }),
                           let url = URL(string: validCombo.gStaticUrl),
                           let rightEmoji = await kitchen.emoji(from: rightCodepoint) {

                            loadedItems.append(MixedEmojiItem(
                                leftBase: baseEmoji,
                                rightBase: rightEmoji,
                                imageUrl: url
                            ))
                        }
                    }
                }
            }

            let finalCategories = tempCategories.map { key, value in
                EmojiCategory(name: key, emojis: value)
            }.sorted { cat1, cat2 in
                let index1 = self.categoryOrder.firstIndex(of: cat1.name) ?? 999
                let index2 = self.categoryOrder.firstIndex(of: cat2.name) ?? 999
                return index1 < index2
            }

            let items = loadedItems // let is sendable safe

            await MainActor.run {
                self.allCombinations = items
                self.categorizedBaseEmojis = finalCategories
                self.emojiKeywords = tempKeywords
                self.isLoading = false
                // Initial selection: do NOT record it as a recent yet.
                self.updateSelection(left: self.selectedLeft, right: self.selectedRight)
                self.didInitialLoad = true
            }
        }
    }

    private func mapToDisplayCategory(_ raw: String) -> String {
        if raw.contains("smiley") || raw.contains("emotion") || raw.contains("people") { return "Smileys and Emotions" }
        if raw.contains("animal") || raw.contains("nature") { return "Animals and Nature" }
        if raw.contains("food") || raw.contains("drink") { return "Food and Drink" }
        if raw.contains("travel") || raw.contains("place") { return "Travel and Places" }
        if raw.contains("activit") || raw.contains("event") { return "Activities and Events" }
        if raw.contains("object") { return "Objects" }
        if raw.contains("symbol") { return "Symbols" }
        return "Other"
    }

    // MARK: - Selection

    /// Updates the current equation (left + right) and resolves the result image.
    /// When a valid combination is found it is recorded as a recent creation.
    func updateSelection(left: String, right: String) {
        selectedLeft = left
        selectedRight = right

        let urlString = EmojiKitchen.shared.getCombinationUrl(left: left, right: right)
        selectedResultUrl = urlString.flatMap { URL(string: $0) }

        if let urlString = urlString, didInitialLoad {
            recordRecent(left: left, right: right, urlString: urlString)
        }

        if let data = EmojiKitchen.shared.getCombinations(for: left) {
            currentAvailableRightEmojis = data.combinations.keys.compactMap { key in
                EmojiKitchen.shared.emoji(from: key)
            }
        } else {
            currentAvailableRightEmojis = []
        }

        updateSpecificCombinations(for: left)
    }

    private func updateSpecificCombinations(for base: String) {
        specificCombinations = allCombinations.filter { $0.leftBase == base }
    }

    /// Sets the equation from a previously created combination (recent / favorite / grid).
    func selectCombination(_ item: MixedEmojiItem) {
        withAnimation {
            updateSelection(left: item.leftBase, right: item.rightBase)
        }
    }

    /// Called when a basic emoji is tapped from the picker.
    /// Unlike before, this *creates* a real combination by choosing a right
    /// emoji that actually yields a merged result, instead of just showing
    /// the two base emojis side by side.
    func selectBaseEmojiFromPicker(_ emoji: String) {
        let kitchen = EmojiKitchen.shared
        var chosenRight: String?

        if let data = kitchen.getCombinations(for: emoji), !data.combinations.isEmpty {
            // Prefer the first right emoji that produces a valid merged image.
            for key in data.combinations.keys {
                if let rightEmoji = kitchen.emoji(from: key),
                   kitchen.getCombinationUrl(left: emoji, right: rightEmoji) != nil {
                    chosenRight = rightEmoji
                    break
                }
            }
            // Fallback: any representable right emoji.
            if chosenRight == nil {
                chosenRight = data.combinations.keys.compactMap { kitchen.emoji(from: $0) }.first
            }
        }

        updateSelection(left: emoji, right: chosenRight ?? "❓")

        withAnimation {
            currentPage = .specificMixed
        }
    }

    // MARK: - Randomize

    func randomizeAll() {
        guard let randomLeft = allBaseEmojis.randomElement() else { return }
        guard let data = EmojiKitchen.shared.getCombinations(for: randomLeft),
              !data.combinations.isEmpty,
              let randomRightKey = data.combinations.keys.randomElement(),
              let randomRightEmoji = EmojiKitchen.shared.emoji(from: randomRightKey) else {
            randomizeAll()
            return
        }
        updateSelection(left: randomLeft, right: randomRightEmoji)
    }

    func randomizeLeftOnly() {
        guard let newLeft = allBaseEmojis.randomElement() else { return }
        guard let data = EmojiKitchen.shared.getCombinations(for: newLeft) else {
            randomizeLeftOnly()
            return
        }
        let validRights = data.combinations.keys.compactMap { EmojiKitchen.shared.emoji(from: $0) }

        if validRights.contains(selectedRight) {
            updateSelection(left: newLeft, right: selectedRight)
        } else if let randomNewRight = validRights.randomElement() {
            updateSelection(left: newLeft, right: randomNewRight)
        }
    }

    func randomizeRightOnly() {
        guard !currentAvailableRightEmojis.isEmpty,
              let randomRight = currentAvailableRightEmojis.randomElement() else { return }

        updateSelection(left: selectedLeft, right: randomRight)
    }

    // MARK: - Clearing

    /// Clears just the left base emoji (the central result updates automatically).
    func clearLeft() {
        selectedLeft = ""
        refreshResultOnly()
    }

    /// Clears just the right base emoji (the central result updates automatically).
    func clearRight() {
        selectedRight = ""
        refreshResultOnly()
    }

    /// Empties the central canvas: no base emojis and no merged image.
    func clearCanvas() {
        selectedLeft = ""
        selectedRight = ""
        selectedResultUrl = nil
    }

    /// Recomputes only the result image without recording a recent (used by clear actions).
    private func refreshResultOnly() {
        let urlString = EmojiKitchen.shared.getCombinationUrl(left: selectedLeft, right: selectedRight)
        selectedResultUrl = urlString.flatMap { URL(string: $0) }
    }

    // MARK: - Recents

    private func recordRecent(left: String, right: String, urlString: String) {
        guard let url = URL(string: urlString) else { return }
        let item = MixedEmojiItem(leftBase: left, rightBase: right, imageUrl: url)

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
        guard let raw = UserDefaults.standard.array(forKey: recentsKey) as? [[String]] else { return }
        recentCombinations = raw.compactMap { parts in
            guard parts.count == 3, let url = URL(string: parts[2]) else { return nil }
            return MixedEmojiItem(leftBase: parts[0], rightBase: parts[1], imageUrl: url)
        }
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

    /// Toggles the favorite state of the *current* equation (if it has a result).
    func toggleFavoriteCurrent() {
        guard let url = selectedResultUrl else { return }
        let item = MixedEmojiItem(leftBase: selectedLeft, rightBase: selectedRight, imageUrl: url)
        toggleFavorite(item)
    }

    func isCurrentFavorite() -> Bool {
        guard let url = selectedResultUrl else { return false }
        let item = MixedEmojiItem(leftBase: selectedLeft, rightBase: selectedRight, imageUrl: url)
        return isFavorite(item)
    }

    private func saveFavorites() {
        let raw = favoriteCombinations.map { [$0.leftBase, $0.rightBase, $0.imageUrl.absoluteString] }
        UserDefaults.standard.set(raw, forKey: favoritesKey)
    }

    private func loadFavorites() {
        guard let raw = UserDefaults.standard.array(forKey: favoritesKey) as? [[String]] else { return }
        favoriteCombinations = raw.compactMap { parts in
            guard parts.count == 3, let url = URL(string: parts[2]) else { return nil }
            return MixedEmojiItem(leftBase: parts[0], rightBase: parts[1], imageUrl: url)
        }
    }

    // MARK: - Search

    /// Basic emoji tables filtered by the trimmed, case-insensitive search
    /// text. Matches the emoji itself or its metadata keywords; categories
    /// without matches are omitted.
    var filteredCategorizedBaseEmojis: [EmojiCategory] {
        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !query.isEmpty else { return categorizedBaseEmojis }

        return categorizedBaseEmojis.compactMap { category in
            let matches = category.emojis.filter { emoji in
                if emoji.lowercased().contains(query) { return true }
                if let keywords = emojiKeywords[emoji],
                   keywords.contains(where: { $0.lowercased().contains(query) }) {
                    return true
                }
                return false
            }
            return matches.isEmpty ? nil : EmojiCategory(name: category.name, emojis: matches)
        }
    }

    // MARK: - Clipboard

    /// Downloads the current result and writes it to the general pasteboard.
    /// Network and image decoding failures leave the clipboard unchanged.
    func copyImageToClipboard() {
        guard let url = selectedResultUrl else { return }
        Task {
            do {
                let (data, _) = try await URLSession.shared.data(from: url)
                if let image = UIImage(data: data) {
                    UIPasteboard.general.image = image
                    await MainActor.run {
                        self.toastMessage = "Copied to clipboard!"
                        self.showToast = true
                        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                            self.showToast = false
                        }
                    }
                }
            } catch { print("Failed copy") }
        }
    }
}
