//
//  ContentView.swift
//  Emoji Kitchen
//  krisub@
//

import SwiftUI

// Root SwiftUI view for the standalone app.
//
// This type builds the header, search field, and three pages. Business state
// and persistence live in `EmojiRepositoryViewModel`; this view only renders
// that state and forwards user actions to it.

/// The root view for the standalone app.
struct ContentView: View {
    @StateObject private var viewModel = EmojiRepositoryViewModel()

    let mixedColumns = [
        GridItem(.adaptive(minimum: 70, maximum: 100), spacing: 12)
    ]

    let baseColumns = [
        GridItem(.adaptive(minimum: 45, maximum: 60), spacing: 10)
    ]

    var body: some View {
        NavigationView {
            ZStack {
                VStack(spacing: 0) {
                    headerSection
                    searchBar
                    Divider().padding(.vertical, 4)

                    TabView(selection: $viewModel.currentPage) {
                        allCombinationsPageView
                            .tag(BottomPageState.allMixed)

                        baseEmojiPickerPageView
                            .tag(BottomPageState.basePicker)

                        specificCombinationsPageView
                            .tag(BottomPageState.specificMixed)
                    }
                    .tabViewStyle(.page(indexDisplayMode: .automatic))
                    .padding(.bottom, 20)
                }

                if viewModel.isLoading { loadingOverlay }
                if viewModel.showToast { toastOverlay }
            }
            .navigationTitle("Emoji Kitchen")
            .navigationBarTitleDisplayMode(.inline)
        }
        // TODO: adapt to color scheme (nil/.none?)
        .preferredColorScheme(.dark)
    }

    // MARK: - Header

    /// The current equation and its randomize, copy, favorite, and clear actions.
    var headerSection: some View {
        VStack(spacing: 16) {
            HStack(spacing: 12) {
                // Left base emoji
                VStack(spacing: 6) {
                    ZStack(alignment: .topTrailing) {
                        Text(viewModel.selectedLeft.isEmpty ? "❔" : viewModel.selectedLeft)
                            .font(.system(size: 50))
                            .frame(width: 64, height: 64)
                            .background(Color(uiColor: .tertiarySystemFill))
                            .cornerRadius(12)

                        if !viewModel.selectedLeft.isEmpty {
                            clearBadge(action: { withAnimation { viewModel.clearLeft() } })
                                .offset(x: 6, y: -6)
                        }
                    }
                    Button(action: { withAnimation { viewModel.randomizeLeftOnly() } }) {
                        diceIcon(color: .blue)
                    }
                }

                Image(systemName: "plus").font(.title3).foregroundColor(.gray)

                // Right base emoji
                VStack(spacing: 6) {
                    ZStack(alignment: .topTrailing) {
                        Text(viewModel.selectedRight.isEmpty ? "❔" : viewModel.selectedRight)
                            .font(.system(size: 50))
                            .frame(width: 64, height: 64)
                            .background(Color(uiColor: .tertiarySystemFill))
                            .cornerRadius(12)

                        if !viewModel.selectedRight.isEmpty {
                            clearBadge(action: { withAnimation { viewModel.clearRight() } })
                                .offset(x: 6, y: -6)
                        }
                    }
                    Button(action: { withAnimation { viewModel.randomizeRightOnly() } }) {
                        diceIcon(color: .orange)
                    }
                }

                Image(systemName: "equal").font(.title3).foregroundColor(.gray)

                // Result / central canvas
                VStack(spacing: 6) {
                    ZStack(alignment: .topTrailing) {
                        if let url = viewModel.selectedResultUrl {
                            resultImageView(url: url, size: 64)
                                .frame(width: 64, height: 64)
                                .background(Color(uiColor: .secondarySystemBackground))
                                .cornerRadius(12)
                        } else {
                            RoundedRectangle(cornerRadius: 12)
                                .fill(Color(uiColor: .secondarySystemBackground))
                                .frame(width: 64, height: 64)
                                .overlay(
                                    Image(systemName: "plus.slash")
                                        .foregroundColor(.gray)
                                )
                        }

                        clearBadge(action: { withAnimation { viewModel.clearCanvas() } }, icon: "trash")
                            .offset(x: 6, y: -6)
                            .opacity(viewModel.hasEquation ? 1 : 0.3)
                            .disabled(!viewModel.hasEquation)
                    }

                    HStack(spacing: 8) {
                        Button(action: { viewModel.copyImageToClipboard() }) {
                            copyLabel
                        }
                        .opacity(viewModel.selectedResultUrl == nil ? 0.3 : 1)
                        .disabled(viewModel.selectedResultUrl == nil)

                        Button(action: { viewModel.toggleFavoriteCurrent() }) {
                            Image(systemName: viewModel.isCurrentFavorite() ? "star.fill" : "star")
                                .foregroundColor(viewModel.isCurrentFavorite() ? .yellow : .white)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 6)
                                .background(Capsule().strokeBorder(Color.white.opacity(0.3)))
                        }
                        .opacity(viewModel.selectedResultUrl == nil ? 0.3 : 1)
                        .disabled(viewModel.selectedResultUrl == nil)
                    }
                }
            }
            .padding(.top, 10)

            HStack(spacing: 12) {
                Button(action: { withAnimation { viewModel.randomizeAll() } }) {
                    controlButtonLabel(text: "Randomize Both", color: .blue)
                }
            }
            .padding(.horizontal, 20)
        }
        .padding(.vertical, 12)
        .background(Color(uiColor: .secondarySystemBackground))
    }

    /// Small circular button used to clear a field or the canvas.
    func clearBadge(action: @escaping () -> Void, icon: String = "xmark") -> some View {
        Button(action: action) {
            Image(systemName: icon == "trash" ? "trash.circle.fill" : "xmark.circle.fill")
                .font(.system(size: 20))
                .foregroundColor(.white)
                .background(Circle().fill(Color.red))
        }
        .accessibilityLabel(icon == "trash" ? "Clear canvas" : "Clear emoji field")
    }

    // MARK: - Search

    /// Search field for the base-emoji tables on the `basePicker` page.
    var searchBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundColor(.gray)
            TextField("Search emojis, e.g. cat, heart, fire…", text: $viewModel.searchText)
                .textFieldStyle(.plain)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)
                .onChange(of: viewModel.searchText) { _, newValue in
                    if !newValue.isEmpty {
                        withAnimation { viewModel.currentPage = .basePicker }
                    }
                }
            if !viewModel.searchText.isEmpty {
                Button(action: { viewModel.searchText = "" }) {
                    Image(systemName: "xmark.circle.fill").foregroundColor(.gray)
                }
                .accessibilityLabel("Clear emoji search")
            }
        }
        .padding(10)
        .background(Color(uiColor: .tertiarySystemFill))
        .cornerRadius(10)
        .padding(.horizontal)
    }

    /// A local search entry point next to the basic emoji tables. It shares
    /// `searchText` with the top field so both stay synchronized.
    var baseEmojiSearchBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundColor(.gray)
            TextField("Filtrar tablas de emojis básicos…", text: $viewModel.searchText)
                .textFieldStyle(.plain)
                .autocorrectionDisabled()
                .textInputAutocapitalization(.never)
            if !viewModel.searchText.isEmpty {
                Button(action: { viewModel.searchText = "" }) {
                    Image(systemName: "xmark.circle.fill").foregroundColor(.gray)
                }
                .accessibilityLabel("Clear emoji search")
            }
        }
        .padding(10)
        .background(Color(uiColor: .tertiarySystemFill))
        .cornerRadius(10)
        .padding(.horizontal)
    }

    // MARK: - Pages

    /// The first page: every loaded combination in an adaptive grid.
    var allCombinationsPageView: some View {
        ScrollView {
            LazyVGrid(columns: mixedColumns, spacing: 12) {
                ForEach(viewModel.allCombinations) { item in
                    comboButton(item: item) {
                        withAnimation { viewModel.selectCombination(item) }
                    }
                }
            }
            .padding()
        }
        .background(Color.black)
    }

    /// Recents, favorites, and the searchable basic-emoji tables.
    var baseEmojiPickerPageView: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 20, pinnedViews: [.sectionHeaders]) {

                // Recents
                if !viewModel.recentCombinations.isEmpty {
                    Section(header: sectionHeader(title: "Recientes")) {
                        ScrollView(.horizontal, showsIndicators: false) {
                            LazyHStack(spacing: 12) {
                                ForEach(viewModel.recentCombinations) { item in
                                    comboButton(item: item) {
                                        withAnimation { viewModel.selectCombination(item) }
                                    }
                                }
                            }
                            .padding(.horizontal)
                            .padding(.vertical, 4)
                        }
                    }
                }

                // Favorites
                if !viewModel.favoriteCombinations.isEmpty {
                    Section(header: sectionHeader(title: "Favoritos")) {
                        ScrollView(.horizontal, showsIndicators: false) {
                            LazyHStack(spacing: 12) {
                                ForEach(viewModel.favoriteCombinations) { item in
                                    comboButton(item: item) {
                                        withAnimation { viewModel.selectCombination(item) }
                                    }
                                }
                            }
                            .padding(.horizontal)
                            .padding(.vertical, 4)
                        }
                    }
                }

                baseEmojiSearchBar

                // Basic emoji tables (filtered by search)
                ForEach(viewModel.filteredCategorizedBaseEmojis) { category in
                    if !category.emojis.isEmpty {
                        Section(header: sectionHeader(title: category.name)) {
                            LazyVGrid(columns: baseColumns, spacing: 15) {
                                ForEach(category.emojis, id: \.self) { emoji in
                                    Button(action: {
                                        viewModel.selectBaseEmojiFromPicker(emoji)
                                    }) {
                                        Text(emoji)
                                            .font(.system(size: 40))
                                            .frame(width: 50, height: 50)
                                            .background(Color(uiColor: .tertiarySystemFill))
                                            .cornerRadius(8)
                                    }
                                }
                            }
                            .padding(.horizontal)
                        }
                    }
                }

                if !viewModel.searchText.isEmpty && viewModel.filteredCategorizedBaseEmojis.isEmpty {
                    Text("No matching emojis")
                        .foregroundColor(.gray)
                        .padding()
                }
            }
            .padding(.vertical)
        }
        .background(Color.black)
    }

    /// Examples for the current left emoji, followed by recent creations and
    /// favorites.
    var specificCombinationsPageView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Combinations for:")
                        .foregroundColor(.gray)
                    Text(viewModel.selectedLeft).font(.title)
                }
                .font(.headline)
                .padding(.horizontal)
                .padding(.top)

                LazyVGrid(columns: mixedColumns, spacing: 12) {
                    ForEach(viewModel.specificCombinations) { item in
                        comboButton(item: item) {
                            withAnimation { viewModel.selectCombination(item) }
                        }
                    }
                }
                .padding()

                // Creations (recents) shown right under the examples
                if !viewModel.recentCombinations.isEmpty {
                    sectionHeader(title: "Tus creaciones (recientes)")
                        .padding(.leading)
                    LazyVGrid(columns: mixedColumns, spacing: 12) {
                        ForEach(viewModel.recentCombinations) { item in
                            comboButton(item: item) {
                                withAnimation { viewModel.selectCombination(item) }
                            }
                        }
                    }
                    .padding()
                }

                // Favorites shown under the examples
                if !viewModel.favoriteCombinations.isEmpty {
                    sectionHeader(title: "Favoritos")
                        .padding(.leading)
                    LazyVGrid(columns: mixedColumns, spacing: 12) {
                        ForEach(viewModel.favoriteCombinations) { item in
                            comboButton(item: item) {
                                withAnimation { viewModel.selectCombination(item) }
                            }
                        }
                    }
                    .padding()
                }
            }
        }
        .background(Color.black)
    }

    // MARK: - Shared components

    /// A tappable combination cell. Tapping selects it; long-press lets you
    /// add/remove it from favorites.
    func comboButton(item: MixedEmojiItem, onSelect: @escaping () -> Void) -> some View {
        Button(action: onSelect) {
            resultImageView(url: item.imageUrl, size: 60)
                .mixedGridStyle()
        }
        .contextMenu {
            if viewModel.isFavorite(item) {
                Button(action: { viewModel.toggleFavorite(item) }) {
                    Label("Remove from Favorites", systemImage: "star.slash")
                }
            } else {
                Button(action: { viewModel.toggleFavorite(item) }) {
                    Label("Add to Favorites", systemImage: "star")
                }
            }
        }
    }

    func sectionHeader(title: String) -> some View {
        Text(title)
            .font(.headline)
            .foregroundColor(.white)
            .padding(.vertical, 8)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(uiColor: .secondarySystemBackground).opacity(0.9))
    }

    func diceIcon(color: Color) -> some View {
        Image(systemName: "dice.fill")
            .font(.title2)
            .frame(width: 44, height: 44)
            .background(color.opacity(0.2))
            .foregroundColor(color)
            .clipShape(Circle())
    }

    var copyLabel: some View {
        Label("Copy", systemImage: "doc.on.doc")
            .font(.caption.bold())
            .padding(.horizontal, 10)
            .padding(.vertical, 6)
            .background(Capsule().strokeBorder(Color.white.opacity(0.3)))
            .foregroundColor(.white)
    }

    func controlButtonLabel(text: String, color: Color) -> some View {
        Text(text)
            .font(.headline)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(color)
            .foregroundColor(.white)
            .cornerRadius(12)
    }

    var loadingOverlay: some View {
        ZStack {
            Color.black.opacity(0.7).ignoresSafeArea()
            VStack(spacing: 20) {
                ProgressView().scaleEffect(1.5).tint(.white)
                Text("Cooking up emojis...").font(.headline).foregroundColor(.white)
            }
        }
    }

    var toastOverlay: some View {
        VStack {
            Spacer()
            Text(viewModel.toastMessage)
                .padding()
                .background(.thinMaterial)
                .cornerRadius(10)
                .padding(.bottom, 50)
                .transition(.move(edge: .bottom).combined(with: .opacity))
        }
        .zIndex(100)
    }

    /// Loads a remote image and provides explicit loading, success, and failure
    /// states. The same component is used by the header and all grids.
    func resultImageView(url: URL?, size: CGFloat) -> some View {
        AsyncImage(url: url) { phase in
            switch phase {
            case .empty: ProgressView().frame(width: size, height: size)
            case .success(let image): image.resizable().aspectRatio(contentMode: .fit).frame(width: size, height: size)
            case .failure: Image(systemName: "questionmark.circle").resizable().padding(10).frame(width: size, height: size).foregroundColor(.gray)
            @unknown default: EmptyView()
            }
        }
    }
}

extension View {
    func mixedGridStyle() -> some View {
        self
            .padding(6)
            .background(Color(uiColor: .secondarySystemBackground))
            .cornerRadius(8)
    }
}
