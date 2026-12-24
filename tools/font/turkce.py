#!/usr/bin/env python3
"""Oyunun yazı tiplerinde eksik Türkçe harfler, yine o yazı tipinin kendi parçalarından kurulur.

  IM Fell English (düz, italik, küçük büyük harf) ve Rye: ğ ş İ Ğ Ş yoktu, tarayıcı başka bir yazıdan ödünç alıyordu.
  Playfair Display SC: ı, büyük harflerin arasında küçük harf kalıyordu ("KıYAFET").

Hepsi SIL Open Font License altındadır; türetilen dosyalar da öyledir ve ayrılmış adları taşımaz.
  python tools/font/turkce.py
"""
import os, math
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.cu2quPen import Cu2QuPen
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'fonts')


class Harfci:
    def __init__(s, dosya):
        s.f = TTFont(os.path.join(KOK, dosya)); s.gs = s.f.getGlyphSet(); s.cm = s.f.getBestCmap(); s.g = s.f['glyf']; s.upm = s.f['head'].unitsPerEm; s.yeni = {}
    def kutu(s, ch): q = s.g[s.cm[ord(ch)]]; return q.xMin, q.yMin, q.xMax, q.yMax
    def en(s, ch): return s.f['hmtx'][s.cm[ord(ch)]][0]
    def koy(s, pen, ch, dx=0, dy=0, k=1): s.gs[s.cm[ord(ch)]].draw(TransformPen(pen, (k, 0, 0, k, dx, dy)))
    def kisa(s, pen, cx, y, w, h, kal, eg=0):
        """ğ'nin yayı: uçları ince, ortası dolgun hilal"""
        c = Cu2QuPen(pen, s.upm / 2000, reverse_direction=False); p = lambda x, yy: (cx + x + yy * eg, y + yy); ic = h * 0.52
        c.moveTo(p(-w / 2, h)); c.curveTo(p(-w * .40, h * .10), p(-w * .20, 0 - kal * .1), p(0, 0 - kal * .1)); c.curveTo(p(w * .20, 0 - kal * .1), p(w * .40, h * .10), p(w / 2, h))
        c.lineTo(p(w / 2 - kal * .62, h * 1.03)); c.curveTo(p(w * .30, ic * .98), p(w * .15, kal * .92), p(0, kal * .92)); c.curveTo(p(-w * .15, kal * .92), p(-w * .30, ic * .98), p(-w / 2 + kal * .62, h * 1.03)); c.closePath()
    def ekle(s, ch, taban, ciz):
        pen = TTGlyphPen(None); s.koy(pen, taban); ciz(pen, s.kutu(taban)); s.yeni[ch] = (pen.glyph(), s.en(taban))
    def yaz(s, cikti, ad, stil='Regular'):
        sira = ['.notdef'] + ['uni%04X' % ord(c) for c in s.yeni]; gl = {'.notdef': TTGlyphPen(None).glyph()}; hm = {'.notdef': (s.upm // 2, 0)}; cm = {}
        for c, (g, en) in s.yeni.items(): n = 'uni%04X' % ord(c); gl[n] = g; cm[ord(c)] = n; hm[n] = (en, 0)
        fb = FontBuilder(s.upm, isTTF=True); fb.setupGlyphOrder(sira); fb.setupCharacterMap(cm); fb.setupGlyf(gl)
        for n in sira: hm[n] = (hm[n][0], getattr(gl[n], 'xMin', 0) or 0)
        h, o = s.f['hhea'], s.f['OS/2']; fb.setupHorizontalMetrics(hm); fb.setupHorizontalHeader(ascent=h.ascent, descent=h.descent, lineGap=h.lineGap)
        fb.setupNameTable({'familyName': ad, 'styleName': stil, 'uniqueFontIdentifier': ad + stil, 'fullName': ad, 'psName': ad.replace(' ', '') + '-' + stil, 'version': 'Version 1.0', 'licenseDescription': 'SIL Open Font License 1.1'})
        fb.setupOS2(sTypoAscender=o.sTypoAscender, sTypoDescender=o.sTypoDescender, sTypoLineGap=o.sTypoLineGap, usWinAscent=o.usWinAscent, usWinDescent=o.usWinDescent, usWeightClass=o.usWeightClass, fsSelection=o.fsSelection); fb.setupPost()
        fb.font.flavor = 'woff2'; y = os.path.join(KOK, cikti); fb.save(y); print(cikti, os.path.getsize(y), 'bayt', ''.join(s.yeni))


def bes(dosya, cikti, ad, eg=0, kucuk=False, kal=0.052, **a):
    """ğ ş İ Ğ Ş"""
    h = Harfci(dosya); u = h.upm; mx = lambda k: (k[0] + k[2]) / 2
    ku = h.kutu('n'); ust = a.get('ust', ku[3]); cap = h.kutu('I')[3]; x0 = a.get('gx', 0) * u; bos = 0.075 * u
    def sedil(k):
        def f(pen, b):
            c = h.kutu('¸'); w = (c[0] + c[2]) / 2; h.koy(pen, '¸', mx(b) - w * k + a.get('sx', 0) * u, a.get('sy', 0) * u + (1 - k) * 0, k)
        return f
    h.ekle('ğ', 'g', lambda pen, b: h.kisa(pen, a.get('gm', mx(b) / u) * u, (b[3] if kucuk else ust) + bos, 0.225 * u, 0.115 * u, kal * u, eg))
    h.ekle('ş', 's', sedil(a.get('sk', 0.8)))
    def nokta(pen, b):
        p = h.kutu('.'); k = a.get('nk', 0.86); h.koy(pen, '.', mx(b) - (p[0] + p[2]) / 2 * k + (cap * eg * 0.55), cap + bos - p[1] * k, k)
    h.ekle('İ', 'I', nokta)
    h.ekle('Ğ', 'G', lambda pen, b: h.kisa(pen, mx(b) + eg * cap * .55, cap + bos * 1.1, 0.26 * u, 0.12 * u, kal * 1.1 * u, eg))
    h.ekle('Ş', 'S', sedil(a.get('Sk', 0.92)))
    h.yaz(cikti, ad)


def kucuk_i(dosya, cikti, stil):
    h = Harfci(dosya); pen = TTGlyphPen(None); h.koy(pen, 'i'); h.yeni['ı'] = (pen.glyph(), h.en('i')); h.yaz(cikti, 'Frontier Caps', stil)


if __name__ == '__main__':
    bes('im-fell-english-normal-latin.woff2', 'im-fell-english-normal-tr.woff2', 'IM Fell English')
    bes('im-fell-english-italic-latin.woff2', 'im-fell-english-italic-tr.woff2', 'IM Fell English Italic', eg=0.24, gm=0.235)
    bes('im-fell-english-sc-normal-latin.woff2', 'im-fell-english-sc-normal-tr.woff2', 'IM Fell English SC', kucuk=True)
    bes('rye-normal-latin.woff2', 'rye-normal-tr.woff2', 'Frontier West', kal=0.07)
    kucuk_i('playfair-display-sc-normal-400-latin.woff2', 'frontier-caps-400.woff2', 'Regular')
    kucuk_i('playfair-display-sc-normal-700-latin.woff2', 'frontier-caps-700.woff2', 'Bold')
