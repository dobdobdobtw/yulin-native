#include "native_sky.hpp"

#include <algorithm>
#include <cmath>

namespace yulin {
namespace {
constexpr float Pi = 3.1415926535f;

void setColor(SDL_Renderer* renderer, Uint8 r, Uint8 g, Uint8 b, Uint8 a = 255) {
    SDL_SetRenderDrawColor(renderer, r, g, b, a);
}

void drawFilledCircle(SDL_Renderer* renderer, int cx, int cy, int radius,
                      Uint8 r, Uint8 g, Uint8 b, Uint8 a) {
    if (radius <= 0) return;
    setColor(renderer, r, g, b, a);
    for (int y = -radius; y <= radius; ++y) {
        const int halfWidth = static_cast<int>(std::sqrt(static_cast<float>(radius * radius - y * y)));
        SDL_RenderDrawLine(renderer, cx - halfWidth, cy + y, cx + halfWidth, cy + y);
    }
}

float lerp(float a, float b, float t) { return a + (b - a) * t; }
Uint8 channel(float value) { return static_cast<Uint8>(std::clamp(value, 0.0f, 255.0f)); }
}

void NativeSky::render(SDL_Renderer* renderer, int width, int height, int horizon,
                       float yaw, float pitch, float worldTime) const {
    if (!renderer || width <= 0 || height <= 0) return;
    const int skyBottom = std::clamp(horizon, 0, height);
    const float skyHeight = static_cast<float>(std::max(1, skyBottom));

    // 以太陽高度控制日夜：啟動時為白天，時間推進後自然進入黃昏與夜晚。
    const float solarAngle = std::fmod(worldTime * 0.018f + 1.10f, 2.0f * Pi);
    const float sunElevation = std::sin(solarAngle);
    const float daylight = std::clamp(0.5f + 0.5f * sunElevation, 0.06f, 1.0f);
    const float sunset = std::clamp(1.0f - std::abs(sunElevation) * 3.2f, 0.0f, 1.0f) * daylight;

    // 大氣散射天空：天頂深藍，接近地平線時變淡並帶有暖色霧光。
    for (int y = 0; y < skyBottom; ++y) {
        const float t = static_cast<float>(y) / skyHeight;
        const float horizonBlend = std::pow(t, 1.55f);
        const float zenithR = lerp(16.0f, 58.0f, 1.0f - daylight);
        const float zenithG = lerp(54.0f, 76.0f, 1.0f - daylight);
        const float zenithB = lerp(132.0f, 105.0f, 1.0f - daylight);
        const float horizonR = lerp(166.0f, 37.0f, 1.0f - daylight) + sunset * 78.0f;
        const float horizonG = lerp(205.0f, 53.0f, 1.0f - daylight) + sunset * 38.0f;
        const float horizonB = lerp(222.0f, 91.0f, 1.0f - daylight) + sunset * 8.0f;
        setColor(renderer,
                 channel(lerp(zenithR, horizonR, horizonBlend)),
                 channel(lerp(zenithG, horizonG, horizonBlend)),
                 channel(lerp(zenithB, horizonB, horizonBlend)));
        SDL_RenderDrawLine(renderer, 0, y, width, y);
    }

    const float viewOffset = yaw * 0.16f + std::sin(worldTime * 0.003f) * 0.04f;
    const int sunX = width / 2 + static_cast<int>(std::sin(solarAngle + viewOffset) * width * 0.36f);
    const int sunY = static_cast<int>(skyHeight * 0.57f - sunElevation * skyHeight * 0.43f - pitch * height * 0.18f);
    const int sunRadius = std::max(13, width / 55);

    if (sunElevation > -0.16f) {
        // 多層透明光暈，讓太陽和天空產生自然的泛光過渡。
        for (int ring = sunRadius * 8; ring > sunRadius; ring -= 3) {
            const float distance = static_cast<float>(ring - sunRadius) / static_cast<float>(sunRadius * 7);
            const Uint8 alpha = static_cast<Uint8>(std::clamp(5.0f + (1.0f - distance) * 20.0f, 4.0f, 24.0f));
            drawFilledCircle(renderer, sunX, sunY, ring, 255, static_cast<Uint8>(190 + sunset * 45), 92, alpha);
        }
        drawFilledCircle(renderer, sunX, sunY, sunRadius + 5, 255, 190, 76, 125);
        drawFilledCircle(renderer, sunX, sunY, sunRadius, 255, static_cast<Uint8>(226 + sunset * 25), 148, 245);
        drawFilledCircle(renderer, sunX - sunRadius / 3, sunY - sunRadius / 3, std::max(2, sunRadius / 4), 255, 249, 219, 210);
    } else {
        const int moonX = width / 2 + static_cast<int>(std::sin(solarAngle + Pi + viewOffset) * width * 0.36f);
        const int moonY = static_cast<int>(skyHeight * 0.57f + sunElevation * skyHeight * 0.40f - pitch * height * 0.12f);
        drawFilledCircle(renderer, moonX, moonY, sunRadius + 3, 165, 185, 220, 35);
        drawFilledCircle(renderer, moonX, moonY, sunRadius, 232, 237, 215, 225);
        drawFilledCircle(renderer, moonX + sunRadius / 3, moonY - sunRadius / 5, sunRadius, 31, 49, 87, 255);
    }

    if (daylight < 0.32f) {
        for (int star = 0; star < 58; ++star) {
            const int x = (star * 97 + 41) % width;
            const int y = 14 + ((star * 53 + 23) % std::max(1, skyBottom - 24));
            const Uint8 glow = static_cast<Uint8>(150 + (star % 4) * 20);
            setColor(renderer, glow, glow, static_cast<Uint8>(glow - 15), 185);
            SDL_RenderDrawPoint(renderer, x, y);
            if (star % 11 == 0) SDL_RenderDrawLine(renderer, x - 2, y, x + 2, y);
        }
    }

    // 分層積雲：每朵雲由多個圓形體積組成，並以風向緩慢漂移。
    for (int cloud = 0; cloud < 7; ++cloud) {
        const int drift = static_cast<int>(worldTime * (7.0f + cloud * 0.8f));
        const int cloudWidth = 150 + (cloud % 3) * 48;
        const int x = ((cloud * 241 + drift) % (width + cloudWidth + 80)) - cloudWidth;
        const int y = 48 + (cloud * 43) % std::max(70, skyBottom / 2);
        const int base = 25 + (cloud % 3) * 14;
        const Uint8 cloudR = static_cast<Uint8>(std::clamp(188.0f + daylight * 52.0f - sunset * 38.0f, 80.0f, 245.0f));
        const Uint8 cloudG = static_cast<Uint8>(std::clamp(198.0f + daylight * 47.0f - sunset * 32.0f, 90.0f, 245.0f));
        const Uint8 cloudB = static_cast<Uint8>(std::clamp(211.0f + daylight * 42.0f - sunset * 20.0f, 100.0f, 250.0f));
        drawFilledCircle(renderer, x + base, y + 16, base, cloudR, cloudG, cloudB, 32);
        drawFilledCircle(renderer, x + cloudWidth / 3, y, base + 14, cloudR, cloudG, cloudB, 42);
        drawFilledCircle(renderer, x + cloudWidth / 2, y - 5, base + 20, cloudR, cloudG, cloudB, 48);
        drawFilledCircle(renderer, x + cloudWidth * 3 / 4, y + 8, base + 10, cloudR, cloudG, cloudB, 38);
        setColor(renderer, static_cast<Uint8>(cloudR * 0.72f), static_cast<Uint8>(cloudG * 0.74f), static_cast<Uint8>(cloudB * 0.78f), 23);
        SDL_RenderDrawLine(renderer, x + 12, y + 30, x + cloudWidth - 12, y + 30);
    }

    // 地平線薄霧，將天空與地面柔和地接起來。
    for (int band = 0; band < 18 && skyBottom - band >= 0; ++band) {
        setColor(renderer, channel(145 + daylight * 35), channel(170 + daylight * 35), channel(170 + daylight * 38), static_cast<Uint8>(8 + (17 - band)));
        SDL_RenderDrawLine(renderer, 0, skyBottom - band, width, skyBottom - band);
    }
}

} // namespace yulin
