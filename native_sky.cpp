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

    if (panorama_ && textureWidth_ > 0 && textureHeight_ > 0) {
        // 從寬幅天空全景取出第一人稱視野，左右轉頭時貼圖會平滑水平移動。
        const float horizontal = std::fmod(yaw / (2.0f * Pi) + 0.5f, 1.0f);
        const int sourceWidth = std::max(1, static_cast<int>(textureWidth_ * 0.28f));
        const int sourceHeight = std::max(1, static_cast<int>(textureHeight_ * 0.82f));
        int sourceX = static_cast<int>(horizontal * textureWidth_) - sourceWidth / 2;
        while (sourceX < 0) sourceX += textureWidth_;
        sourceX %= textureWidth_;
        const int sourceY = std::clamp(static_cast<int>(textureHeight_ * 0.04f + pitch * textureHeight_ * 0.18f), 0, textureHeight_ - sourceHeight);
        const SDL_Rect destination{0, 0, width, skyBottom};
        if (sourceX + sourceWidth <= textureWidth_) {
            const SDL_Rect source{sourceX, sourceY, sourceWidth, sourceHeight};
            SDL_RenderCopy(renderer, panorama_, &source, &destination);
        } else {
            const int firstWidth = textureWidth_ - sourceX;
            const int secondWidth = sourceWidth - firstWidth;
            const int firstScreenWidth = width * firstWidth / sourceWidth;
            const SDL_Rect firstSource{sourceX, sourceY, firstWidth, sourceHeight};
            const SDL_Rect firstDestination{0, 0, firstScreenWidth, skyBottom};
            const SDL_Rect secondSource{0, sourceY, secondWidth, sourceHeight};
            const SDL_Rect secondDestination{firstScreenWidth, 0, width - firstScreenWidth, skyBottom};
            SDL_RenderCopy(renderer, panorama_, &firstSource, &firstDestination);
            SDL_RenderCopy(renderer, panorama_, &secondSource, &secondDestination);
        }
        // 貼圖已含真實太陽與雲層；只疊加很淡的地平線霧，避免破壞照片細節。
        for (int band = 0; band < 12 && skyBottom - band >= 0; ++band) {
            setColor(renderer, 210, 221, 216, static_cast<Uint8>(7 + (11 - band)));
            SDL_RenderDrawLine(renderer, 0, skyBottom - band, width, skyBottom - band);
        }
        return;
    }

    // 找不到 BMP 時保留程序化 fallback，確保遊戲仍能啟動。
    const float solarAngle = std::fmod(worldTime * 0.018f + 1.10f, 2.0f * Pi);
    const float sunElevation = std::sin(solarAngle);
    const float daylight = std::clamp(0.5f + 0.5f * sunElevation, 0.06f, 1.0f);
    const float sunset = std::clamp(1.0f - std::abs(sunElevation) * 3.2f, 0.0f, 1.0f) * daylight;
    for (int y = 0; y < skyBottom; ++y) {
        const float t = static_cast<float>(y) / skyHeight;
        const float horizonBlend = std::pow(t, 1.55f);
        setColor(renderer,
                 channel(lerp(lerp(16.0f, 58.0f, 1.0f - daylight), lerp(166.0f, 37.0f, 1.0f - daylight) + sunset * 78.0f, horizonBlend)),
                 channel(lerp(lerp(54.0f, 76.0f, 1.0f - daylight), lerp(205.0f, 53.0f, 1.0f - daylight) + sunset * 38.0f, horizonBlend)),
                 channel(lerp(lerp(132.0f, 105.0f, 1.0f - daylight), lerp(222.0f, 91.0f, 1.0f - daylight) + sunset * 8.0f, horizonBlend)));
        SDL_RenderDrawLine(renderer, 0, y, width, y);
    }
    const int sunX = width / 2 + static_cast<int>(std::sin(solarAngle + yaw * 0.16f) * width * 0.36f);
    const int sunY = static_cast<int>(skyHeight * 0.57f - sunElevation * skyHeight * 0.43f - pitch * height * 0.18f);
    const int sunRadius = std::max(13, width / 55);
    if (sunElevation > -0.16f) {
        for (int ring = sunRadius * 8; ring > sunRadius; ring -= 3) drawFilledCircle(renderer, sunX, sunY, ring, 255, 210, 105, 16);
        drawFilledCircle(renderer, sunX, sunY, sunRadius + 5, 255, 190, 76, 125);
        drawFilledCircle(renderer, sunX, sunY, sunRadius, 255, static_cast<Uint8>(226 + sunset * 25), 148, 245);
    }
}

} // namespace yulin
