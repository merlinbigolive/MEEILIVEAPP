import { CodeTab, CreatorAppState } from '../types/creator';

function esc(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"');
}

export function generatePlatformCode(
  tab: CodeTab,
  state: CreatorAppState
): string {
  const { theme, profile, socials, quickHub, featuredVideo, products } = state;

  if (tab === 'tokens') {
    return `export const CreatorBioTheme = {
  preset: '${state.themeKey}',
  colors: {
    canvas: '${theme.canvasBg}',
    surfaceCard: '${theme.cardBg}',
    surfaceElevated: '${theme.elevBg}',
    borderSubtle: '${theme.borderSubtle}',
    textPrimary: '${theme.textPrimary}',
    textSecondary: '${theme.textSecondary}',
    textMuted: '${theme.textMuted}',
    accent: '${theme.accentColor}',
    ctaBackground: '${theme.ctaBg}',
    ctaText: '${theme.ctaText}',
  },
  radii: {
    sm: ${Math.max(8, theme.radius - 4)},
    md: ${theme.radius},
    lg: ${theme.radius + 8},
    pill: 999,
  },
} as const;`;
  }

  if (tab === 'reactNative') {
    const enabledSocials = socials
      .filter((s) => s.enabled)
      .map((s) => `'${esc(s.name)}'`)
      .join(', ');
    return `import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

export function CreatorBioScreen({ onAddToCart }: { onAddToCart: (id: string) => void }) {
  const socials = [${enabledSocials}];
  const products = ${JSON.stringify(
    products.map(({ id, name, price }) => ({ id, name, price })),
    null,
    4
  )};

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.container}>
        <Image source={{ uri: '${esc(profile.bannerUrl)}' }} style={styles.banner} />
        <View style={styles.headerContent}>
          <Image source={{ uri: '${esc(profile.avatarUrl)}' }} style={styles.avatar} />
          <Text style={styles.name}>${esc(profile.name)}</Text>
          <Text style={styles.tagline}>${esc(profile.tagline)}</Text>
          <Text style={styles.bio}>${esc(profile.bio)}</Text>
          <View style={styles.socialRow}>
            {socials.map((label) => (
              <TouchableOpacity key={label} style={styles.socialButton}>
                <Text style={styles.socialText}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.videoCard}>
          <Text style={styles.kicker}>${esc(featuredVideo.badge)}</Text>
          <Text style={styles.videoTitle}>${esc(featuredVideo.title)}</Text>
          <Text style={styles.videoDesc}>${esc(featuredVideo.description)}</Text>
          <TouchableOpacity style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>${esc(featuredVideo.ctaLabel)}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Shop My Favorites</Text>
        <View style={styles.grid}>
          {products.map((item) => (
            <View key={item.id} style={styles.productCard}>
              <Text style={styles.productTitle} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.productPrice}>$\{item.price.toFixed(2)}</Text>
              <TouchableOpacity style={styles.addBtn} onPress={() => onAddToCart(item.id)}>
                <Text style={styles.addBtnText}>Add</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '${theme.canvasBg}' },
  container: { paddingBottom: 32 },
  banner: { width: '100%', height: 220 },
  headerContent: { alignItems: 'center', paddingHorizontal: 20, marginTop: -46 },
  avatar: { width: 92, height: 92, borderRadius: 46, borderWidth: 3, borderColor: '#FFFFFF' },
  name: { color: '${theme.textPrimary}', fontSize: 24, fontWeight: '700', marginTop: 10 },
  tagline: { color: '${theme.textSecondary}', fontSize: 11, letterSpacing: 1.4, marginTop: 4 },
  bio: { color: '${theme.textMuted}', fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  socialRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, justifyContent: 'center' },
  socialButton: { backgroundColor: '${theme.cardBg}', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  socialText: { color: '${theme.textPrimary}', fontSize: 12, fontWeight: '600' },
  videoCard: { margin: 16, padding: 16, backgroundColor: '${theme.cardBg}', borderRadius: ${theme.radius} },
  kicker: { color: '${theme.accentColor}', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  videoTitle: { color: '${theme.textPrimary}', fontSize: 18, fontWeight: '700', marginTop: 4 },
  videoDesc: { color: '${theme.textMuted}', fontSize: 12, marginTop: 4, lineHeight: 17 },
  primaryButton: { marginTop: 12, backgroundColor: '${theme.ctaBg}', paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  primaryButtonText: { color: '${theme.ctaText}', fontSize: 13, fontWeight: '700' },
  sectionTitle: { color: '${theme.textPrimary}', fontSize: 17, fontWeight: '700', marginHorizontal: 16, marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', padding: 12, gap: 8 },
  productCard: { width: '48%', backgroundColor: '${theme.cardBg}', borderRadius: ${Math.max(8, theme.radius - 4)}, padding: 12 },
  productTitle: { color: '${theme.textPrimary}', fontSize: 13, fontWeight: '600' },
  productPrice: { color: '${theme.textMuted}', fontSize: 12, marginTop: 2 },
  addBtn: { marginTop: 10, backgroundColor: '${theme.elevBg}', paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  addBtnText: { color: '${theme.textPrimary}', fontSize: 12, fontWeight: '600' },
});`;
  }

  if (tab === 'swiftui') {
    return `import SwiftUI

struct CreatorBioView: View {
    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                VStack(spacing: 10) {
                    AsyncImage(url: URL(string: "${esc(profile.bannerUrl)}")) { image in
                        image.resizable().scaledToFill()
                    } placeholder: {
                        Color(hex: "${theme.cardBg}")
                    }
                    .frame(height: 220)
                    .clipped()

                    AsyncImage(url: URL(string: "${esc(profile.avatarUrl)}")) { image in
                        image.resizable().scaledToFill()
                    } placeholder: {
                        Circle().fill(Color(hex: "${theme.elevBg}"))
                    }
                    .frame(width: 92, height: 92)
                    .clipShape(Circle())
                    .overlay(Circle().stroke(Color.white, lineWidth: 3))
                    .offset(y: -46)
                    .padding(.bottom, -46)

                    Text("${esc(profile.name)}")
                        .font(.title2.bold())
                        .foregroundColor(Color(hex: "${theme.textPrimary}"))

                    Text("${esc(profile.tagline)}")
                        .font(.caption.weight(.semibold))
                        .foregroundColor(Color(hex: "${theme.textSecondary}"))

                    Text("${esc(profile.bio)}")
                        .font(.footnote)
                        .multilineTextAlignment(.center)
                        .foregroundColor(Color(hex: "${theme.textMuted}"))
                        .padding(.horizontal, 24)
                }

                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 2), spacing: 10) {
                    ${quickHub
                      .map(
                        (item) => `VStack(alignment: .leading, spacing: 4) {
                        Text("${esc(item.title)}").font(.subheadline.bold()).foregroundColor(Color(hex: "${theme.textPrimary}"))
                        Text("${esc(item.subtitle)}").font(.caption2).foregroundColor(Color(hex: "${theme.textMuted}"))
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(14)
                    .background(Color(hex: "${theme.cardBg}"))
                    .cornerRadius(${theme.radius})`
                      )
                      .join('\n                    ')}
                }
                .padding(.horizontal, 16)

                VStack(alignment: .leading, spacing: 8) {
                    Text("${esc(featuredVideo.badge)}")
                        .font(.caption2.bold())
                        .foregroundColor(Color(hex: "${theme.accentColor}"))
                    Text("${esc(featuredVideo.title)}")
                        .font(.headline)
                        .foregroundColor(Color(hex: "${theme.textPrimary}"))
                    Text("${esc(featuredVideo.description)}")
                        .font(.caption)
                        .foregroundColor(Color(hex: "${theme.textMuted}"))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(Color(hex: "${theme.cardBg}"))
                .cornerRadius(${theme.radius})
                .padding(.horizontal, 16)
            }
            .padding(.bottom, 32)
        }
        .background(Color(hex: "${theme.canvasBg}").ignoresSafeArea())
    }
}`;
  }

  return `package com.creatorkit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun CreatorBioScreen(onAddToBag: (String) -> Unit) {
    val canvasColor = Color(0xFF${theme.canvasBg.replace('#', '')})
    val cardColor = Color(0xFF${theme.cardBg.replace('#', '')})
    val textPrimary = Color(0xFF${theme.textPrimary.replace('#', '')})
    val textMuted = Color(0xFF${theme.textMuted.replace('#', '')})
    val accentColor = Color(0xFF${theme.accentColor.replace('#', '')})

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(canvasColor),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "${esc(profile.name)}",
                    color = textPrimary,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "${esc(profile.tagline)}",
                    color = accentColor,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "${esc(profile.bio)}",
                    color = textMuted,
                    fontSize = 13.sp
                )
            }
        }

        item {
            Surface(
                color = cardColor,
                shape = RoundedCornerShape(${theme.radius}.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(text = "${esc(featuredVideo.badge)}", color = accentColor, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(text = "${esc(featuredVideo.title)}", color = textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(text = "${esc(featuredVideo.description)}", color = textMuted, fontSize = 13.sp)
                }
            }
        }
    }
}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildStandaloneHtml(state: CreatorAppState): string {
  const { theme, profile, socials, quickHub, featuredVideo, products, footer } =
    state;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${escapeHtml(profile.name)} — Official Storefront</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&family=Playfair+Display:wght@700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body style="background:${theme.canvasBg};color:${theme.textPrimary};font-family:'Plus Jakarta Sans',sans-serif;" class="min-h-screen flex justify-center">
  <main class="w-full max-w-[430px] pb-12">
    <div class="relative h-60 overflow-hidden">
      <img src="${escapeHtml(profile.bannerUrl)}" alt="${escapeHtml(profile.name)}" class="w-full h-full object-cover" />
      <div class="absolute inset-0" style="background:linear-gradient(to bottom, rgba(0,0,0,0.25), ${theme.canvasBg});"></div>
      <p style="font-family:'Caveat',cursive;" class="absolute top-6 left-5 text-3xl text-white/95 whitespace-pre-line -rotate-3">${escapeHtml(profile.scriptText)}</p>
    </div>
    <div class="-mt-12 relative z-10 flex flex-col items-center px-5 text-center">
      <img src="${escapeHtml(profile.avatarUrl)}" alt="${escapeHtml(profile.name)}" class="w-24 h-24 rounded-full object-cover border-4 border-white shadow-xl" />
      <div class="mt-3 flex flex-wrap items-center justify-center gap-2">
        <h1 style="font-family:'Playfair Display',serif;" class="text-2xl font-bold">${escapeHtml(profile.name)}</h1>
        ${
          profile.subscriptionEnabled
            ? `<span style="background:linear-gradient(135deg,#b8860b,#f6d365,#fff0a8,#d4af37);color:#1a1204;" class="px-3 py-1 rounded-full text-[11px] font-bold shadow-md">${escapeHtml(profile.subscriptionLabel || 'Golden VIP')} · $${Number(profile.subscriptionMonthlyPrice || 9.99).toFixed(2)}</span>`
            : ''
        }
      </div>
      <p style="color:${theme.textSecondary};" class="mt-1 text-xs font-semibold">${escapeHtml(profile.tagline)}</p>
      <p style="color:${theme.textMuted};" class="mt-2 text-xs leading-relaxed">${escapeHtml(profile.bio)}</p>
      <div class="mt-4 flex gap-2 flex-wrap justify-center">
        ${socials
          .filter((s) => s.enabled)
          .map(
            (s) =>
              `<a href="${escapeHtml(s.url)}" target="_blank" style="background:${theme.cardBg};border-color:${theme.borderSubtle};" class="px-3.5 py-2 rounded-full border text-xs font-semibold">${escapeHtml(s.name)}</a>`
          )
          .join('')}
      </div>
    </div>
    <div class="px-4 mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      ${quickHub
        .map(
          (c) =>
            `<div style="border-radius:${theme.radius}px;" class="relative h-32 overflow-hidden"><img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.title)}" class="w-full h-full object-cover"/><div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent"></div><div class="absolute bottom-2 inset-x-2.5 text-white"><p class="text-xs font-bold truncate">${escapeHtml(c.title)}</p><p class="text-[10px] opacity-80 truncate">${escapeHtml(c.subtitle)}</p></div></div>`
        )
        .join('')}
    </div>
    <div class="px-4 mt-4">
      <div style="background:${theme.cardBg};border-color:${theme.borderSubtle};border-radius:${theme.radius}px;" class="border overflow-hidden flex">
        <img src="${escapeHtml(featuredVideo.thumbnailUrl)}" alt="${escapeHtml(featuredVideo.title)}" class="w-2/5 object-cover" />
        <div class="p-3.5 flex-1">
          <span style="color:${theme.accentColor};" class="text-[10px] font-bold uppercase tracking-wider">${escapeHtml(featuredVideo.badge)}</span>
          <h2 style="font-family:'Playfair Display',serif;" class="text-base font-bold mt-1">${escapeHtml(featuredVideo.title)}</h2>
          <p style="color:${theme.textMuted};" class="text-xs mt-1">${escapeHtml(featuredVideo.description)}</p>
        </div>
      </div>
    </div>
    <div class="px-4 mt-5">
      <h3 style="font-family:'Playfair Display',serif;" class="text-base font-bold mb-2.5">Shop My Favorites</h3>
      <div class="grid grid-cols-2 gap-2.5">
        ${products
          .map(
            (p) =>
              `<div style="background:${theme.cardBg};border-color:${theme.borderSubtle};border-radius:${Math.max(8, theme.radius - 4)}px;" class="border overflow-hidden"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" class="w-full h-24 object-cover"/><div class="p-2.5"><p class="text-xs font-bold truncate">${escapeHtml(p.name)}</p><p style="color:${theme.textMuted};" class="text-xs">$${Number(p.price).toFixed(2)}</p></div></div>`
          )
          .join('')}
      </div>
    </div>
    <footer class="mt-8 text-center text-xs opacity-75">${escapeHtml(footer.brandLabel)}</footer>
  </main>
</body>
</html>`;
}
