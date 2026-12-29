import SwiftUI

#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

/// Adaptive colors keep the same SwiftUI code readable in light and dark
/// appearances on iOS and macOS without forcing a dark color scheme.
extension Color {
    static var appPageBackground: Color {
        #if canImport(UIKit)
        return Color(uiColor: .systemBackground)
        #else
        return Color(nsColor: .windowBackground)
        #endif
    }

    static var appSurfaceBackground: Color {
        #if canImport(UIKit)
        return Color(uiColor: .secondarySystemBackground)
        #else
        return Color(nsColor: .underPageBackground)
        #endif
    }

    static var appFieldBackground: Color {
        #if canImport(UIKit)
        return Color(uiColor: .tertiarySystemFill)
        #else
        return Color(nsColor: .controlBackground)
        #endif
    }
}

extension View {
    /// Liquid Glass for floating surfaces on OS 26 and later. Earlier systems
    /// get a standard translucent material instead of an unavailable API.
    /// Apply this after padding and framing so the glass follows the control's
    /// visible bounds rather than only its text.
    @ViewBuilder
    func liquidGlassSurface(cornerRadius: CGFloat = 18, interactive: Bool = false) -> some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            self.glassEffect(.regular.interactive(interactive), in: .rect(cornerRadius: cornerRadius))
        } else {
            self.background(
                .ultraThinMaterial,
                in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
            )
        }
    }
}
