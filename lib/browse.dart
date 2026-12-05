import 'package:flutter/material.dart';
import 'app_state.dart';
import 'hero_carousel.dart';
import 'models.dart';
import 'screens.dart';
import 'sports.dart';
import 'theme.dart';
import 'widgets.dart';

class BrowseScreen extends StatefulWidget {
  final AppState state;
  final Kind kind;
  const BrowseScreen({super.key, required this.state, required this.kind});

  @override
  State<BrowseScreen> createState() => _BrowseScreenState();
}

class _BrowseScreenState extends State<BrowseScreen> {
  String? _group;

  AppState get state => widget.state;
  Kind get kind => widget.kind;

  Map<String, List<Item>> _groups(List<Item> items) {
    final g = <String, List<Item>>{};
    for (final i in items) {
      (g[i.group] ??= []).add(i);
    }
    return g;
  }

  @override
  Widget build(BuildContext context) {
    // Imposta la palette in base al tipo di sezione
    if (kind == Kind.live) {
      Palette.setDazn();
    } else {
      Palette.setNetflix();
    }

    return ListenableBuilder(
      listenable: state,
      builder: (context, _) => ColoredBox(
        color: AppColors.background,
        child: _body(context),
      ),
    );
  }

  Widget _body(BuildContext context) {
    final items = state.itemsOf(kind);
    if (items.isEmpty) {
      return Center(
        child: state.loading
            ? const CircularProgressIndicator(color: AppColors.daznYellow)
            : Padding(
                padding: const EdgeInsets.all(32),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text(state.error ?? 'Nessun contenuto in questa sezione.',
                      textAlign: TextAlign.center),
                  if (state.error != null) ...[
                    const SizedBox(height: 16),
                    FilledButton(
                        onPressed: () => state.reload(),
                        style: FilledButton.styleFrom(
                            backgroundColor: Palette.primary,
                            foregroundColor: Colors.black),
                        child: const Text('Riprova')),
                  ],
                ]),
              ),
      );
    }

    final live = kind == Kind.live;
    final groups = _groups(items);
    if (_group != null && !groups.containsKey(_group)) _group = null;
    final sc = uiScale(context);

    // Card factory: usa il widget giusto per la sezione
    Widget card(Item i) => live
        ? DaznLiveCard(
            item: i,
            fav: state.isFav(i),
            onTap: () => openItem(context, state, i),
            onLong: () => state.toggleFav(i))
        : NetflixPosterCard(
            item: i,
            progress: state.progressOf(i.url),
            onTap: () => openItem(context, state, i));

    // Altezze rail
    final h = live ? (300 * sc * 9 / 16 + 60) : (140 * sc * 1.5 + 40);

    // Carosello hero
    final slides = live ? _liveSlides(context) : _vodSlides(context);
    Widget hero = const SizedBox.shrink();
    if (slides.isNotEmpty) {
      hero = HeroCarousel(
        slides: slides,
        active: state.heroActiveFor(kind.index),
        netflix: !live,
        previews: state.previews,
        startMuted: !state.heroSound,
        posterSeconds: state.posterSecs,
      );
    }

    final slivers = <Widget>[SliverToBoxAdapter(child: hero)];

    // ─── DAZN: "Partite in programma" sempre in cima ───
    if (live && state.matches.isNotEmpty) {
      slivers.add(SliverToBoxAdapter(
        child: Rail(
          title: 'Partite in programma',
          titleColor: AppColors.daznYellow,
          height: 220,
          children: [
            for (final m in state.matches.take(10))
              MatchCard(match: m, onWatch: () => showChannelPicker(context, state, m)),
          ],
        ),
      ));
    }

    // Chip categorie
    if (live) {
      slivers.add(SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.only(top: 20),
          child: GenreChips(
            groups: groups.keys.toList(),
            selected: _group,
            onSelect: (g) => setState(() => _group = g),
            daznStyle: true,
          ),
        ),
      ));
    } else {
      slivers.add(SliverToBoxAdapter(
        child: Padding(
          padding: const EdgeInsets.only(top: 20),
          child: GenreChips(
            groups: groups.keys.toList(),
            selected: _group,
            onSelect: (g) => setState(() => _group = g),
            daznStyle: false,
          ),
        ),
      ));
    }

    // Se categoria selezionata → griglia
    if (_group != null) {
      final list = groups[_group]!;
      slivers.add(SliverPadding(
        padding: EdgeInsets.fromLTRB(sidePad(context), 18, sidePad(context), 0),
        sliver: SliverGrid(
          gridDelegate: live
              ? const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 340,
                  mainAxisExtent: 240,
                  mainAxisSpacing: 20,
                  crossAxisSpacing: 20)
              : const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 160,
                  mainAxisExtent: 280,
                  mainAxisSpacing: 16,
                  crossAxisSpacing: 12),
          delegate: SliverChildBuilderDelegate(
            (c, i) => Align(alignment: Alignment.topLeft, child: card(list[i])),
            childCount: list.length,
          ),
        ),
      ));
    } else {
      // Rail orizzontali
      final rails = <Widget>[];
      final recents = state.recents.where((i) => i.kind == kind).toList();
      final favs = live ? state.favoriteLive : <Item>[];
      final railColor = live ? AppColors.daznYellow : Colors.white;

      if (recents.isNotEmpty) {
        rails.add(Rail(
          title: live ? 'Visti di recente' : 'Continua a guardare',
          titleColor: railColor,
          height: h,
          children: [for (final i in recents) card(i)],
        ));
      }
      if (favs.isNotEmpty) {
        rails.add(Rail(
          title: 'La mia lista',
          titleColor: railColor,
          height: h,
          children: [for (final i in favs) card(i)],
        ));
      }
      for (final e in groups.entries) {
        rails.add(Rail(
          title: e.key,
          titleColor: railColor,
          height: h,
          onSeeAll: () => setState(() => _group = e.key),
          children: [for (final i in (live ? e.value : e.value.take(40))) card(i)],
        ));
      }
      slivers.add(SliverList(delegate: SliverChildListDelegate(rails)));
    }

    slivers.add(const SliverToBoxAdapter(child: SizedBox(height: 100)));
    return CustomScrollView(slivers: slivers);
  }

  List<HeroSlide> _vodSlides(BuildContext context) {
    final withImg = state.itemsOf(kind).where((i) => i.image != null).toList();
    if (withImg.isEmpty) return [];
    return [
      for (final i in withImg.take(6))
        HeroSlide(
          id: i.id,
          badge: i.kind == Kind.movie ? 'Film' : 'Serie TV',
          title: i.name,
          subtitle: i.group,
          live: false,
          image: i.image,
          preview: i.url.isEmpty ? null : i,
          onWatch: () => openItem(context, state, i),
          onChange: () => showInfo(context, state, i),
          poster: (ctx) => VodPoster(item: i),
        ),
    ];
  }

  List<HeroSlide> _liveSlides(BuildContext context) {
    final out = <HeroSlide>[];
    for (final m in state.matches.take(6)) {
      final best = state.bestChannel(m);
      out.add(HeroSlide(
        id: '${m.home}-${m.away}',
        badge: m.league,
        title: '${m.home} – ${m.away}',
        subtitle: m.when,
        live: m.live,
        preview: best,
        onWatch: () => (best != null && state.hasPreferred(m))
            ? openItem(context, state, best)
            : showChannelPicker(context, state, m),
        onChange: () => showChannelPicker(context, state, m),
        poster: (ctx) => EventPoster(match: m),
      ));
    }
    // Se non ci sono partite, mostra i canali preferiti come hero
    if (out.isEmpty) {
      for (final c in state.heroChannels.take(6)) {
        out.add(HeroSlide(
          id: c.id,
          badge: 'I miei canali',
          title: c.name,
          subtitle: c.group,
          live: false,
          preview: c,
          onWatch: () => openItem(context, state, c),
        ));
      }
    }
    return out;
  }
}
