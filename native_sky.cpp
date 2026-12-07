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
                       float cameraX, float cameraY, float yaw, float pitch,
                       float fov, float worldTime) const {
    if (!renderer || width <= 0 || height <= 0) return;
    // 地面使用真實 pitch 投影後，向上看時的地面起始線可能低於
    // 傳統 horizon；天空若仍只畫到 horizon，中間會留下 SDL 清除色黑帶。
    // 讓天空至少填到地面實際開始的位置，兩個模組不再產生空隙。
    const float projectionForGround = static_cast<float>(height) * 0.46f;
    const int groundStart = static_cast<int>(height * 0.5f -
                                             projectionForGround * std::tan(pitch));
    const int skyBottom = std::clamp(std::max(horizon, groundStart), 0, height);
    // 背景梯度先填滿整個畫面；3D 地面會在其有效投影區域上覆蓋它。
    // 這避免極端俯角移除 2D 地板補底後露出黑色清除色。
    const float skyHeight = static_cast<float>(std::max(1, height));
    // 世界時間以較慢速度推進，避免太陽在測試時快速橫越天空。
    const float solarAngle = std::fmod(worldTime * 0.018f + 1.10f, 2.0f * Pi);
    const float sunElevation = std::sin(solarAngle);
    const float daylight = std::clamp(0.5f + 0.5f * sunElevation, 0.06f, 1.0f);
    const float sunset = std::clamp(1.0f - std::abs(sunElevation) * 3.2f, 0.0f, 1.0f) * daylight;

    for (int y = 0; y < height; ++y) {
        const float t = static_cast<float>(y) / skyHeight;
        const float horizonBlend = std::pow(t, 1.55f);
        setColor(renderer,
                 channel(lerp(35.0f, 150.0f, horizonBlend) + sunset * 50.0f),
                 channel(lerp(135.0f, 215.0f, horizonBlend) + sunset * 20.0f),
                 channel(lerp(235.0f, 250.0f, horizonBlend)));
        SDL_RenderDrawLine(renderer, 0, y, width, y);
    }

    const float forwardX = std::sin(yaw);
    const float forwardY = -std::cos(yaw);
    const float rightX = std::cos(yaw);
    const float rightY = std::sin(yaw);
    const float projection = static_cast<float>(height) * 0.46f;

    // 將固定在天空世界方向的物件投影到第一人稱畫面。
    auto project = [&](float x, float y, float z, int& screenX, int& screenY, int& radius) {
        const float dx = x - cameraX;
        const float dy = y - cameraY;
        const float depth = dx * forwardX + dy * forwardY;
        if (depth <= 0.12f) return false;
        const float lateral = dx * rightX + dy * rightY;
        screenX = width / 2 + static_cast<int>(lateral / depth / std::tan(fov * 0.5f) * width * 0.5f);
        screenY = horizon - static_cast<int>((z - 1.65f) * projection / depth) - static_cast<int>(pitch * height * 0.18f);
        // 雲層使用較大的世界尺度，避免遠景只剩幾個小白點。
        radius = std::clamp(static_cast<int>(projection * 0.36f / depth), 5, width / 8);
        return screenX > -radius * 12 && screenX < width + radius * 12 && screenY > -radius * 12 && screenY < skyBottom + radius * 4;
    };

    // 太陽在世界中沿著太陽軌道移動；轉動視角只會改變它在畫面中的投影位置。
    const float sunXWorld = std::cos(solarAngle) * 58.0f;
    const float sunYWorld = std::sin(solarAngle) * 58.0f;
    int sunX = 0, sunY = 0, sunRadius = 0;
    if (sunElevation > -0.16f && project(sunXWorld, sunYWorld, 38.0f + sunElevation * 18.0f, sunX, sunY, sunRadius)) {
        // 太陽是天空中的發光圓盤，不應因遠距離投影縮成幾個像素。
        sunRadius = std::clamp(static_cast<int>(projection * 0.78f / 58.0f), 18, width / 7);
        for (int ring = sunRadius * 8; ring > sunRadius; ring -= 3) drawFilledCircle(renderer, sunX, sunY, ring, 255, 210, 105, 16);
        drawFilledCircle(renderer, sunX, sunY, sunRadius + 5, 255, 190, 76, 125);
        drawFilledCircle(renderer, sunX, sunY, sunRadius, 255, static_cast<Uint8>(226 + sunset * 25), 148, 245);
    }

    // 雲朵擁有自己的世界座標與速度，不再把 yaw 加到螢幕 X 座標上。
    for (int i = 0; i < 10; ++i) {
        const float cloudSpeed = 0.075f + i * 0.012f;
        const float cloudX = std::fmod(-55.0f + i * 23.0f + worldTime * cloudSpeed, 190.0f) - 95.0f;
        const float cloudY = -30.0f + i * 13.5f;
        const float cloudZ = 17.0f + (i % 4) * 4.0f;
        int cx = 0, cy = 0, cr = 0;
        if (!project(cloudX, cloudY, cloudZ, cx, cy, cr)) continue;
        const int cloudWidth = std::max(42, cr * 8);
        const int baseY = cy + cr / 3;
        drawFilledCircle(renderer, cx - cloudWidth * 2 / 5, baseY, std::max(8, cr * 2 / 3), 222, 237, 250, 125);
        drawFilledCircle(renderer, cx - cloudWidth / 5, cy - cr / 5, std::max(10, cr * 4 / 5), 248, 252, 255, 160);
        drawFilledCircle(renderer, cx + cloudWidth / 12, cy - cr / 3, std::max(12, cr * 5 / 4), 255, 255, 255, 180);
        drawFilledCircle(renderer, cx + cloudWidth * 2 / 5, baseY, std::max(9, cr * 3 / 4), 232, 244, 252, 140);
        setColor(renderer, 245, 250, 255, 120);
        SDL_RenderDrawLine(renderer, cx - cloudWidth / 2, cy + cr, cx + cloudWidth / 2, cy + cr);
    }
}

} // namespace yulin
