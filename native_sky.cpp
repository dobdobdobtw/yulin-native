#include "native_sky.hpp"

#include <algorithm>
#include <cmath>

namespace yulin {
namespace {
constexpr float Pi = 3.1415926535f;

void setColor(SDL_Renderer* renderer, Uint8 r, Uint8 g, Uint8 b, Uint8 a = 255) {
    SDL_SetRenderDrawColor(renderer, r, g, b, a);
}

void fill(SDL_Renderer* renderer, SDL_Rect rect, Uint8 r, Uint8 g, Uint8 b, Uint8 a = 255) {
    setColor(renderer, r, g, b, a);
    SDL_RenderFillRect(renderer, &rect);
}
}

void NativeSky::render(SDL_Renderer* renderer, int width, int height, int horizon,
                       float yaw, float pitch, float worldTime) const {
    if (!renderer || width <= 0 || height <= 0) return;
    const int skyBottom = std::clamp(horizon, 0, height);
    const float dayPhase = std::fmod(worldTime * 0.018f, 2.0f * Pi);
    const float daylight = std::clamp(0.5f + 0.5f * std::cos(dayPhase), 0.12f, 1.0f);

    for (int y = 0; y < skyBottom; ++y) {
        const float t = skyBottom <= 1 ? 1.0f : static_cast<float>(y) / static_cast<float>(skyBottom - 1);
        const float horizonWarmth = std::pow(t, 1.7f);
        const Uint8 r = static_cast<Uint8>(12.0f + daylight * 36.0f + horizonWarmth * 82.0f);
        const Uint8 g = static_cast<Uint8>(24.0f + daylight * 52.0f + horizonWarmth * 62.0f);
        const Uint8 b = static_cast<Uint8>(61.0f + daylight * 82.0f - horizonWarmth * 22.0f);
        setColor(renderer, r, g, b);
        SDL_RenderDrawLine(renderer, 0, y, width, y);
    }

    const float viewCenter = yaw * 0.22f + std::sin(worldTime * 0.004f) * 0.08f;
    const int sunX = width / 2 + static_cast<int>(std::sin(viewCenter + 1.0f) * width * 0.34f);
    const int sunY = skyBottom / 3 - static_cast<int>(pitch * height * 0.18f);
    const int sunRadius = std::max(12, width / 42);
    if (daylight > 0.3f) {
        for (int ring = sunRadius; ring > 0; --ring) {
            const Uint8 alpha = static_cast<Uint8>(std::clamp(10 + (sunRadius - ring) * 5, 20, 190));
            fill(renderer, {sunX - ring, sunY - ring, ring * 2, ring * 2}, 255, 207, 91, alpha);
        }
    } else {
        const int moonX = width - width / 5 + static_cast<int>(std::sin(yaw * 0.1f) * 40.0f);
        const int moonY = skyBottom / 4 - static_cast<int>(pitch * height * 0.12f);
        fill(renderer, {moonX - 18, moonY - 18, 36, 36}, 225, 232, 202, 220);
        fill(renderer, {moonX - 8, moonY - 19, 36, 36}, 27, 46, 82, 255);
    }

    if (daylight < 0.6f) {
        for (int star = 0; star < 42; ++star) {
            const int x = (star * 97 + 41) % width;
            const int y = 16 + ((star * 53 + 23) % std::max(1, skyBottom - 30));
            const Uint8 glow = static_cast<Uint8>(115 + (star % 4) * 25);
            setColor(renderer, glow, glow, static_cast<Uint8>(glow - 10), 170);
            SDL_RenderDrawPoint(renderer, x, y);
        }
    }

    // 低對比雲層：用數個固定橢圓近似雲，不引入外部素材依賴。
    for (int cloud = 0; cloud < 6; ++cloud) {
        const int drift = static_cast<int>(worldTime * (0.012f + cloud * 0.001f));
        const int x = ((cloud * 263 + drift) % (width + 260)) - 130;
        const int y = 54 + (cloud * 47) % std::max(60, skyBottom / 2);
        const int w = 120 + (cloud % 3) * 42;
        const int h = 18 + (cloud % 2) * 8;
        const Uint8 cloudShade = static_cast<Uint8>(120 + daylight * 75.0f);
        fill(renderer, {x, y, w, h}, cloudShade, static_cast<Uint8>(cloudShade + 8), static_cast<Uint8>(cloudShade + 20), 38);
        fill(renderer, {x + w / 5, y - h / 2, w / 3, h}, cloudShade, static_cast<Uint8>(cloudShade + 8), static_cast<Uint8>(cloudShade + 20), 32);
        fill(renderer, {x + w / 2, y - h / 3, w / 3, h}, cloudShade, static_cast<Uint8>(cloudShade + 8), static_cast<Uint8>(cloudShade + 20), 28);
    }
}

} // namespace yulin
