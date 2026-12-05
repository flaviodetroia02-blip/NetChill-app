import 'package:flutter/material.dart';
import 'models.dart';
import 'theme.dart';

Color tone(String seed, {double lightness = 0.28}) {
  final h = seed.codeUnits.fold<int>(0, (a, b) => (a * 31 + b) % 360);
  return HSLColor.fromAHSL(1, h.toDouble(), 0.35, lightness).toColor();
}

double uiFactor = 1.0;
void setUiFactor(double v) => uiFactor = v;

double uiScale(BuildContext c) {
  final w = MediaQuery.of(c).size.width;
  final base = w >= 1700 ? 1.35 : (w >= 1300 ? 1.2 : (w >= 1000 ? 1.1 : 1.0));
  return base * uiFactor;
}

double sidePad(BuildContext c) =>
    (MediaQuery.of(c).size.width * 0.03).clamp(20.0, 64.0).toDouble();

/// Immagine pura: nessun doppio strato, nessun cacheWidth che sgrana.
class Art extends StatelessWidget {
  final String? url;
  final String title;
  final bool contain;
  const Art({super.key, required this.url, required this.title, this.contain = false});

  @override
  Widget build(BuildContext context) {
    final label = Center(
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Text(title,
            textAlign: TextAlign.center,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
    );
    return Stack(fit: StackFit.expand, children: [
      DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [tone(title), tone(title, lightness: 0.12)],
          ),
        ),
      ),
      if (url == null)
        label
      else
        Padding(
          padding: EdgeInsets.all(contain ? 22 : 0),
          child: Image.network(
            url!,
            fit: contain ? BoxFit.contain : BoxFit.cover,
            filterQuality: FilterQuality.high,
            errorBuilder: (_, __, ___) => label,
          ),
        ),
    ]);
  }
}

class FocusTile extends StatefulWidget {
  final Widget Function(bool active) builder;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final double radius, scale;
  final bool border;
  const FocusTile({
    super.key,
    required this.builder,
    required this.onTap,
    this.onLongPress,
    this.radius = 4,
    this.scale = 1.05,
    this.border = true,
  });

  @override
  State<FocusTile> createState() => _FocusTileState();
}

class _FocusTileState extends State<FocusTile> {
  bool _f = false, _h = false;

  @override
  Widget build(BuildContext context) {
    final active = _f || _h;
    return AnimatedScale(
      scale: active ? widget.scale : 1,
      duration: const Duration(milliseconds: 140),
      curve: Curves.easeOutCubic,
      child: InkWell(
        onTap: widget.onTap,
        onLongPress: widget.onLongPress,
        onFocusChange: (v) => setState(() => _f = v),
        onHover: (v) => setState(() => _h = v),
        borderRadius: BorderRadius.circular(widget.radius),
        focusColor: Colors.transparent,
        hoverColor: Colors.transparent,
        splashColor: Colors.transparent,
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(widget.radius),
            border: widget.border && _f
                ? Border.all(color: Colors.white, width: 3)
                : null,
          ),
          child: widget.builder(active),
        ),
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// DAZN — Card 16:9 con badge "LIVE" giallo
// ═══════════════════════════════════════════════════════════════════════
class DaznLiveCard extends StatelessWidget {
  final Item item;
  final bool fav;
  final VoidCallback onTap, onLong;
  const DaznLiveCard(
      {super.key, required this.item, required this.fav, required this.onTap, required this.onLong});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: 300 * uiScale(context),
      child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            FocusTile(
              onTap: onTap,
              onLongPress: onLong,
              builder: (_) => AspectRatio(
                aspectRatio: 16 / 9,
                child: Stack(fit: StackFit.expand, children: [
                  Art(url: item.image, title: item.name, contain: true),
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Color(0x00000000), Color(0x88000000)],
                        stops: [0.6, 1],
                      ),
                    ),
                  ),
                  // Badge "LIVE" giallo DAZN
                  Positioned(
                    left: 10,
                    top: 10,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      color: AppColors.daznYellow,
                      child: const Text('LIVE',
                          style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w900,
                              color: Colors.black,
                              letterSpacing: 0.5)),
                    ),
                  ),
                  if (fav)
                    const Positioned(
                        right: 10,
                        top: 10,
                        child: Icon(Icons.favorite_rounded,
                            size: 18, color: AppColors.daznYellow)),
                ]),
              ),
            ),
            const SizedBox(height: 10),
            Text(item.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
            const SizedBox(height: 2),
            Text(item.group,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 12, color: Colors.grey)),
          ]),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// NETFLIX — Film: poster verticale 2:3 | Serie: locandina orizzontale 16:9
// ═══════════════════════════════════════════════════════════════════════
class NetflixPosterCard extends StatelessWidget {
  final Item item;
  final VoidCallback onTap;
  final double? progress;
  const NetflixPosterCard(
      {super.key, required this.item, required this.onTap, this.progress});

  @override
  Widget build(BuildContext context) {
    final p = progress;
    final isSeries = item.kind == Kind.series;

    // NETFLIX: film = 2:3 (poster verticale), serie = 16:9 (locandina orizzontale)
    final ratio = isSeries ? 16 / 9 : 2 / 3;
    final cardWidth = isSeries ? 260.0 * uiScale(context) : 140.0 * uiScale(context);

    return SizedBox(
      width: cardWidth,
      child: FocusTile(
        radius: 4,
        scale: 1.06,
        border: false,
        onTap: onTap,
        builder: (_) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            AspectRatio(
              aspectRatio: ratio,
              child: Stack(fit: StackFit.expand, children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: Art(url: item.image, title: item.name),
                ),
                // Barra di progresso "Continua a guardare"
                if (p != null && p > 0.01)
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 0,
                    child: LinearProgressIndicator(
                      value: p,
                      minHeight: 3,
                      backgroundColor: const Color(0x88000000),
                      color: AppColors.netflixRed,
                    ),
                  ),
              ]),
            ),
            // Titolo sotto la locandina (stile Netflix)
            const SizedBox(height: 6),
            Text(item.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    fontSize: 12, fontWeight: FontWeight.w700, color: Colors.white70)),
          ],
        ),
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// RAIL — Riga orizzontale con titolo (stile DAZN/Netflix)
// ═══════════════════════════════════════════════════════════════════════
class Rail extends StatelessWidget {
  final String title;
  final double height;
  final List<Widget> children;
  final VoidCallback? onSeeAll;
  final Color? titleColor;
  const Rail({
    super.key,
    required this.title,
    required this.height,
    required this.children,
    this.onSeeAll,
    this.titleColor,
  });

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (title.isNotEmpty)
        Padding(
          padding: EdgeInsets.fromLTRB(sidePad(context), 24, sidePad(context), 0),
          child: Row(children: [
            Expanded(
              child: Text(title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      fontSize: 20,
                      fontWeight: FontWeight.w900,
                      color: titleColor ?? Colors.white)),
            ),
            if (onSeeAll != null)
              TextButton(
                onPressed: onSeeAll,
                style: TextButton.styleFrom(foregroundColor: AppColors.textSecondary),
                child: const Row(mainAxisSize: MainAxisSize.min, children: [
                  Text('Vedi tutti', style: TextStyle(fontWeight: FontWeight.w600)),
                  Icon(Icons.chevron_right_rounded, size: 18),
                ]),
              ),
          ]),
        ),
      SizedBox(
        height: height,
        child: ListView.builder(
          scrollDirection: Axis.horizontal,
          padding: EdgeInsets.symmetric(horizontal: sidePad(context), vertical: 12),
          itemCount: children.length,
          itemBuilder: (_, i) =>
              Padding(padding: const EdgeInsets.only(right: 10), child: children[i]),
        ),
      ),
    ]);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// MatchCard — scheda partita in stile DAZN
// ═══════════════════════════════════════════════════════════════════════
class _TeamBadge extends StatelessWidget {
  final String name;
  final String? url;
  const _TeamBadge({required this.name, required this.url});

  @override
  Widget build(BuildContext context) {
    final initial = Center(
      child: Text(name.isEmpty ? '' : name[0].toUpperCase(),
          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13)),
    );
    return Container(
      width: 32,
      height: 32,
      padding: const EdgeInsets.all(4),
      clipBehavior: Clip.antiAlias,
      decoration: const BoxDecoration(color: AppColors.surfaceHigh, shape: BoxShape.circle),
      child: url == null
          ? initial
          : Image.network(url!, fit: BoxFit.contain, errorBuilder: (_, __, ___) => initial),
    );
  }
}

class MatchCard extends StatelessWidget {
  final Fixture match;
  final VoidCallback onWatch;
  const MatchCard({super.key, required this.match, required this.onWatch});

  @override
  Widget build(BuildContext context) {
    Widget team(String name, String? badge) => Row(children: [
          _TeamBadge(name: name, url: badge),
          const SizedBox(width: 10),
          Expanded(
            child: Text(name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          ),
        ]);
    return Container(
      width: 300 * uiScale(context),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: const Color(0x1AFFFFFF)),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: Text(match.league,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                    color: AppColors.daznYellow,
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5)),
          ),
          Text(match.when,
              style: TextStyle(
                  fontSize: 12,
                  fontWeight: match.live ? FontWeight.w800 : FontWeight.w500,
                  color: match.live ? AppColors.daznYellow : AppColors.textSecondary)),
        ]),
        const SizedBox(height: 14),
        team(match.home, match.homeBadge),
        const SizedBox(height: 10),
        team(match.away, match.awayBadge),
        const Spacer(),
        SizedBox(
          width: double.infinity,
          child: FilledButton(
            onPressed: onWatch,
            style: FilledButton.styleFrom(
                backgroundColor: AppColors.daznYellow, foregroundColor: Colors.black),
            child: const Text('Guarda ora',
                style: TextStyle(fontWeight: FontWeight.w900)),
          ),
        ),
      ]),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// Chip e tab (categorie e giorni)
// ═══════════════════════════════════════════════════════════════════════
class DayTabs extends StatelessWidget {
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onSelect;
  const DayTabs({super.key, required this.labels, required this.selected, required this.onSelect});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 44,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: EdgeInsets.symmetric(horizontal: sidePad(context)),
        itemCount: labels.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (_, i) => ChoiceChip(
          label: Text(labels[i]),
          selected: i == selected,
          showCheckmark: false,
          onSelected: (_) => onSelect(i),
          selectedColor: AppColors.daznYellow,
          backgroundColor: AppColors.surface,
          side: BorderSide.none,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
          labelStyle: TextStyle(
            fontWeight: FontWeight.w700,
            color: i == selected ? Colors.black : AppColors.textSecondary,
          ),
        ),
      ),
    );
  }
}

class GenreChips extends StatelessWidget {
  final List<String> groups;
  final String? selected;
  final ValueChanged<String?> onSelect;
  final bool daznStyle;
  const GenreChips({
    super.key,
    required this.groups,
    required this.selected,
    required this.onSelect,
    this.daznStyle = true,
  });

  @override
  Widget build(BuildContext context) {
    final activeColor = daznStyle ? AppColors.daznYellow : AppColors.netflixRed;
    return SizedBox(
      height: 44,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: EdgeInsets.symmetric(horizontal: sidePad(context)),
        itemCount: groups.length + 1,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (_, i) {
          final label = i == 0 ? 'Tutti' : groups[i - 1];
          final sel = i == 0 ? selected == null : selected == label;
          return ChoiceChip(
            label: Text(label),
            selected: sel,
            showCheckmark: false,
            onSelected: (_) => onSelect(i == 0 ? null : label),
            selectedColor: activeColor,
            backgroundColor: AppColors.surface,
            side: BorderSide.none,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(4)),
            labelStyle: TextStyle(
              fontWeight: FontWeight.w700,
              color: sel ? Colors.black : AppColors.textSecondary,
            ),
          );
        },
      ),
    );
  }
}

// ═══════════════════════════════════════════════════════════════════════
// VodPoster — locandina per il carosello hero (film/serie)
// ═══════════════════════════════════════════════════════════════════════
class VodPoster extends StatelessWidget {
  final Item item;
  const VodPoster({super.key, required this.item});

  @override
  Widget build(BuildContext context) {
    final img = item.image;
    final fallback = DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [tone(item.name, lightness: 0.3), Colors.black],
        ),
      ),
    );
    if (img == null) return fallback;
    return Stack(fit: StackFit.expand, children: [
      fallback,
      Image.network(img,
          fit: BoxFit.cover,
          alignment: const Alignment(0, -0.25),
          filterQuality: FilterQuality.high,
          errorBuilder: (_, __, ___) => fallback),
      const ColoredBox(color: Color(0x55000000)),
    ]);
  }
}

// ═══════════════════════════════════════════════════════════════════════
// EventPoster + FeaturedBanner (fallback) — mantenuti identici
// ═══════════════════════════════════════════════════════════════════════
class _BigBadge extends StatelessWidget {
  final String name;
  final String? url;
  const _BigBadge({required this.name, required this.url});

  @override
  Widget build(BuildContext context) {
    final initial = Center(
      child: Text(name.isEmpty ? '' : name[0].toUpperCase(),
          style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 40)),
    );
    return Container(
      width: 104,
      height: 104,
      padding: const EdgeInsets.all(16),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: const Color(0x22FFFFFF),
        border: Border.all(color: const Color(0x33FFFFFF)),
      ),
      child: url == null
          ? initial
          : Image.network(url!, fit: BoxFit.contain, errorBuilder: (_, __, ___) => initial),
    );
  }
}

class EventPoster extends StatelessWidget {
  final Fixture match;
  const EventPoster({super.key, required this.match});

  Widget _side(String name, String? badge) => SizedBox(
        width: 150,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          _BigBadge(name: name, url: badge),
          const SizedBox(height: 10),
          Text(name,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
        ]),
      );

  @override
  Widget build(BuildContext context) {
    return Stack(fit: StackFit.expand, children: [
      DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.centerLeft,
            end: Alignment.centerRight,
            colors: [
              tone(match.home, lightness: 0.3),
              const Color(0xFF0B0B0D),
              tone(match.away, lightness: 0.3),
            ],
            stops: const [0, 0.5, 1],
          ),
        ),
      ),
      Align(
        alignment: const Alignment(0, -0.35),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(match.league.toUpperCase(),
                style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 4,
                    color: Color(0xB3FFFFFF))),
            const SizedBox(height: 20),
            Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              _side(match.home, match.homeBadge),
              const SizedBox(width: 24),
              Column(children: [
                const SizedBox(height: 28),
                const Text('VS',
                    style: TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 2,
                        color: AppColors.daznYellow)),
                const SizedBox(height: 8),
                Text(match.when, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
              ]),
              const SizedBox(width: 24),
              _side(match.away, match.awayBadge),
            ]),
          ]),
        ),
      ),
    ]);
  }
}

class FeaturedBanner extends StatelessWidget {
  final Item item;
  final bool fav, cover;
  final String playLabel;
  final VoidCallback onPlay, onFav;
  const FeaturedBanner({
    super.key,
    required this.item,
    required this.fav,
    required this.cover,
    required this.playLabel,
    required this.onPlay,
    required this.onFav,
  });

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final bg = DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [tone(item.name, lightness: 0.34), AppColors.background],
        ),
      ),
    );
    return SizedBox(
      height: 400,
      child: Stack(fit: StackFit.expand, children: [
        if (cover && item.image != null)
          Image.network(item.image!,
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
              filterQuality: FilterQuality.high,
              errorBuilder: (_, __, ___) => bg)
        else
          bg,
        const DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0x00111113), AppColors.background],
              stops: [0.35, 1],
            ),
          ),
        ),
        Positioned(
          left: 24,
          right: 24,
          bottom: 28,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(item.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: text.headlineMedium),
            const SizedBox(height: 6),
            Text(item.group, style: text.bodySmall),
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: onPlay,
              icon: const Icon(Icons.play_arrow_rounded),
              label: Text(playLabel),
              style: FilledButton.styleFrom(
                backgroundColor: Palette.primary,
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 14),
              ),
            ),
          ]),
        ),
      ]),
    );
  }
}
