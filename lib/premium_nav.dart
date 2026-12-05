import 'package:flutter/material.dart';
import 'theme.dart';

class NavEntry {
  final String label;
  final IconData icon;
  const NavEntry(this.label, this.icon);
}

class PremiumNav extends StatelessWidget {
  final List<NavEntry> entries;
  final int index;
  final ValueChanged<int> onChanged;
  final bool labelsAlways;

  const PremiumNav({
    super.key,
    required this.entries,
    required this.index,
    required this.onChanged,
    this.labelsAlways = false,
  });

  @override
  Widget build(BuildContext context) {
    // Determina il colore attivo in base alla tab
    final activeColor = index == 0 ? AppColors.daznYellow : AppColors.netflixRed;

    return Container(
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        color: const Color(0xEE141414),
        borderRadius: BorderRadius.circular(40),
        border: Border.all(color: const Color(0x1AFFFFFF)),
        boxShadow: const [
          BoxShadow(color: Color(0xAA000000), blurRadius: 20, offset: Offset(0, 6)),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < entries.length; i++)
            _NavButton(
              entry: entries[i],
              selected: i == index,
              showLabel: labelsAlways || i == index,
              activeColor: activeColor,
              onTap: () => onChanged(i),
            ),
        ],
      ),
    );
  }
}

class _NavButton extends StatefulWidget {
  final NavEntry entry;
  final bool selected;
  final bool showLabel;
  final Color activeColor;
  final VoidCallback onTap;
  const _NavButton({
    required this.entry,
    required this.selected,
    required this.showLabel,
    required this.activeColor,
    required this.onTap,
  });

  @override
  State<_NavButton> createState() => _NavButtonState();
}

class _NavButtonState extends State<_NavButton> {
  bool _focused = false;

  @override
  Widget build(BuildContext context) {
    final sel = widget.selected;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 2),
      child: InkWell(
        onTap: widget.onTap,
        onFocusChange: (v) => setState(() => _focused = v),
        borderRadius: BorderRadius.circular(30),
        focusColor: Colors.transparent,
        hoverColor: const Color(0x14FFFFFF),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
          padding: EdgeInsets.symmetric(
              horizontal: widget.showLabel ? 20 : 16, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(30),
            color: sel ? widget.activeColor : null,
            border: Border.all(
              color: _focused && !sel ? Colors.white : Colors.transparent,
              width: 2,
            ),
            boxShadow: sel
                ? [
                    BoxShadow(
                        color: widget.activeColor.withAlpha(102),
                        blurRadius: 16,
                        offset: const Offset(0, 3))
                  ]
                : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(widget.entry.icon,
                  size: 22,
                  color: sel
                      ? Colors.black
                      : AppColors.textSecondary),
              AnimatedSize(
                duration: const Duration(milliseconds: 220),
                curve: Curves.easeOutCubic,
                child: widget.showLabel
                    ? Padding(
                        padding: const EdgeInsets.only(left: 8),
                        child: Text(
                          widget.entry.label,
                          style: TextStyle(
                            fontWeight: FontWeight.w900,
                            color: sel
                                ? Colors.black
                                : AppColors.textSecondary,
                          ),
                        ),
                      )
                    : const SizedBox.shrink(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
