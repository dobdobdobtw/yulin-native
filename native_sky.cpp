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

NativeSky::~NativeSky() { shutdown(); }

bool NativeSky::load(SDL_Renderer* renderer, const char* path) {
    shutdown();
    if (!renderer || !path) return false;
    SDL_Surface* surface = SDL_LoadBMP(path);
    if (!surface) return false;
    panorama_ = SDL_CreateTextureFromSurface(renderer, surface);
    textureWidth_ = surface->w;
    textureHeight_ = surface->h;
    SDL_FreeSurface(surface);
    if (!panorama_) {
        textureWidth_ = textureHeight_ = 0;
        return false;
    }
    SDL_SetTextureBlendMode(panorama_, SDL_BLENDMODE_BLEND);
    return true;
}

void NativeSky::shutdown() {
    if (panorama_) SDL_DestroyTexture(panorama_);
    panorama_ = nullptr;
    textureWidth_ = textureHeight_ = 0;
}

void NativeSky::render(SDL_Renderer* renderer, int width, int height, int horizon,
                       float yaw, float pitch, float worldTime) const {
    if (!renderer || width <= 0 || height <= 0) return;
    const int skyBottom = std::clamp(horizon, 0, height);
    const float skyHeight = static_cast<float>(std::max(1, skyBottom));

    // 藍天模式：天空不再使用假照片全景，改為藍色大氣、移動雲朵與移動太陽。
    const float solarAngle = std::fmod(worldTime * 0.12f + 1.10f, 2.0f * Pi);
    const float sunElevation = std::sin(solarAngle);
    const float daylight = std::clamp(0.5f + 0.5f * sunElevation, 0.06f, 1.0f);
    const float sunset = std::clamp(1.0f - std::abs(sunElevation) * 3.2f, 0.0f, 1.0f) * daylight;
    for (int y = 0; y < skyBottom; ++y) {
        const float t = static_cast<float>(y) / skyHeight;
        const float horizonBlend = std::pow(t, 1.55f);
        setColor(renderer,
                 channel(lerp(35.0f, 150.0f, horizonBlend) + sunset * 50.0f),
                 channel(lerp(135.0f, 215.0f, horizonBlend) + sunset * 20.0f),
                 channel(lerp(235.0f, 250.0f, horizonBlend)));
        SDL_RenderDrawLine(renderer, 0, y, width, y);
    }
    const int sunX = width / 2 + static_cast<int>(std::sin(solarAngle + yaw * 0.16f) * width * 0.40f);
    const int sunY = static_cast<int>(skyHeight * 0.57f - sunElevation * skyHeight * 0.43f - pitch * height * 0.18f);
    const int sunRadius = std::max(13, width / 55);
    if (sunElevation > -0.16f) {
        for (int ring = sunRadius * 8; ring > sunRadius; ring -= 3) drawFilledCircle(renderer, sunX, sunY, ring, 255, 210, 105, 16);
        drawFilledCircle(renderer, sunX, sunY, sunRadius + 5, 255, 190, 76, 125);
        drawFilledCircle(renderer, sunX, sunY, sunRadius, 255, static_cast<Uint8>(226 + sunset * 25), 148, 245);
    }
    for (int i = 0; i < 8; ++i) {
        const int cloudWidth = 110 + (i % 3) * 35;
        const int cloudX = static_cast<int>(std::fmod(i * 207.0f + worldTime * (12.0f + i * 1.7f) + yaw * 18.0f + width * 2.0f, width + cloudWidth * 2.0f)) - cloudWidth;
        const int cloudY = 58 + (i * 47) % std::max(60, skyBottom - 90) - static_cast<int>(pitch * 18.0f);
        drawFilledCircle(renderer, cloudX, cloudY + 8, 27, 245, 250, 255, 155);
        drawFilledCircle(renderer, cloudX + 32, cloudY, 36, 255, 255, 255, 175);
        drawFilledCircle(renderer, cloudX + 72, cloudY + 10, 25, 245, 250, 255, 150);
        setColor(renderer, 255, 255, 255, 125);
        SDL_RenderDrawLine(renderer, cloudX - 20, cloudY + 25, cloudX + cloudWidth, cloudY + 25);
    }
}

} // namespace yulin
