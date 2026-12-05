import 'package:flutter/material.dart';

const kAppName = 'PRIMA';
const kAppTagline = 'Tutto in prima fila';

class AppColors {
  // Base comune
  static const background = Color(0xFF000000); // Nero puro, come DAZN e Netflix
  static const surface = Color(0xFF141414); // Card scure
  static const surfaceHigh = Color(0xFF2A2A2A);
  static const textPrimary = Color(0xFFFFFFFF);
  static const textSecondary = Color(0xFFB3B3B3);

  // DAZN (Live TV)
  static const daznYellow = Color(0xFFFFFF00);
  static const daznDark = Color(0xFF1A1A1A);
  static const accent = daznYellow; // default (cambia in base alla tab)
  static const accentDark = Color(0xFFCCCC00);

  // Netflix (Film/Serie)
  static const netflixRed = Color(0xFFE50914);
  static const netflixDark = Color(0xFFB20710);
}

/// Palette dinamica: l'app la imposta quando cambi tab
class Palette {
  static Color primary = AppColors.daznYellow;
  static Color primaryDark = AppColors.accentDark;
  static bool isDazn = true;

  static void setDazn() {
    primary = AppColors.daznYellow;
    primaryDark = AppColors.accentDark;
    isDazn = true;
  }

  static void setNetflix() {
    primary = AppColors.netflixRed;
    primaryDark = AppColors.netflixDark;
    isDazn = false;
  }
}

ThemeData buildTheme() {
  final base = ThemeData.dark(useMaterial3: true);
  return base.copyWith(
    scaffoldBackgroundColor: AppColors.background,
    colorScheme: const ColorScheme.dark(
      primary: AppColors.daznYellow,
      surface: AppColors.surface,
      onSurface: AppColors.textPrimary,
    ),
    textTheme: base.textTheme
        .apply(bodyColor: AppColors.textPrimary, displayColor: AppColors.textPrimary)
        .copyWith(
          headlineMedium: const TextStyle(
              fontSize: 32,
              fontWeight: FontWeight.w900,
              height: 1.05,
              letterSpacing: -0.8),
          titleMedium: const TextStyle(
              fontSize: 22, fontWeight: FontWeight.w900, letterSpacing: -0.3),
          bodySmall: const TextStyle(fontSize: 13, color: AppColors.textSecondary),
        ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(4),
        borderSide: BorderSide.none,
      ),
    ),
  );
}
