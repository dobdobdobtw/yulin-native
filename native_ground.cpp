#include "native_ground.hpp"

#include <algorithm>
#include <cmath>

namespace yulin {
namespace {
float wrap01(float value) {
    value = std::fmod(value, 1.0f);
    return value < 0.0f ? value + 1.0f : value;
}
}

NativeGround::~NativeGround() { shutdown(); }

bool NativeGround::load(SDL_Renderer* renderer, const char* path) {
    shutdown();
    if (!renderer || !path) return false;
    SDL_Surface* surface = SDL_LoadBMP(path);
    if (!surface) return false;
    texture_ = SDL_CreateTextureFromSurface(renderer, surface);
    textureWidth_ = surface->w;
    textureHeight_ = surface->h;
    SDL_FreeSurface(surface);
    if (!texture_) {
        textureWidth_ = textureHeight_ = 0;
        return false;
    }
    SDL_SetTextureBlendMode(texture_, SDL_BLENDMODE_NONE);
    SDL_SetTextureScaleMode(texture_, SDL_ScaleModeLinear);
    return true;
}

void NativeGround::shutdown() {
    if (texture_) SDL_DestroyTexture(texture_);
    texture_ = nullptr;
    textureWidth_ = textureHeight_ = 0;
}

void NativeGround::render(SDL_Renderer* renderer, int width, int height, int horizon,
                          float worldX, float worldY, float yaw, float fov) const {
    if (!renderer || !texture_ || textureWidth_ <= 0 || textureHeight_ <= 0) return;
    const int floorTop = std::clamp(horizon, 0, height - 1);
    const float forwardX = std::sin(yaw);
    const float forwardY = -std::cos(yaw);
    const float rightX = std::cos(yaw);
    const float rightY = std::sin(yaw);
    const int bandHeight = 2;

    // 逐條地平線掃描線投影俯視地表材質，越靠近鏡頭紋理越大，形成自然透視。
    for (int screenY = floorTop; screenY < height; screenY += bandHeight) {
        const float belowHorizon = static_cast<float>(screenY - floorTop + 1);
        const float distance = std::clamp(0.52f * static_cast<float>(height) / belowHorizon, 0.8f, 80.0f);
        const float halfSpan = distance * std::tan(fov * 0.5f);
        const float centerX = worldX + forwardX * distance;
        const float centerY = worldY + forwardY * distance;
        const float leftX = centerX - rightX * halfSpan;
        const float leftY = centerY - rightY * halfSpan;
        const float u0 = wrap01(leftX * 0.115f + leftY * 0.073f);
        const float v = wrap01(worldX * 0.037f + worldY * 0.051f + distance * 0.021f);
        const int sourceY = std::clamp(static_cast<int>(v * textureHeight_), 0, textureHeight_ - 1);
        const int sourceWidth = std::max(1, static_cast<int>(std::max(0.008f, halfSpan * 0.23f) * textureWidth_));
        const int sourceX = static_cast<int>(u0 * textureWidth_);
        const int destinationY = screenY;
        const int destinationHeight = std::min(bandHeight, height - destinationY);

        if (u0 + static_cast<float>(sourceWidth) / textureWidth_ <= 1.0f) {
            const SDL_Rect source{sourceX, sourceY, sourceWidth, 1};
            const SDL_Rect destination{0, destinationY, width, destinationHeight};
            SDL_RenderCopy(renderer, texture_, &source, &destination);
        } else {
            const int firstWidth = textureWidth_ - sourceX;
            const int secondWidth = sourceWidth - firstWidth;
            const int firstScreenWidth = width * firstWidth / sourceWidth;
            const SDL_Rect firstSource{sourceX, sourceY, firstWidth, 1};
            const SDL_Rect firstDestination{0, destinationY, firstScreenWidth, destinationHeight};
            const SDL_Rect secondSource{0, sourceY, secondWidth, 1};
            const SDL_Rect secondDestination{firstScreenWidth, destinationY, width - firstScreenWidth, destinationHeight};
            SDL_RenderCopy(renderer, texture_, &firstSource, &firstDestination);
            SDL_RenderCopy(renderer, texture_, &secondSource, &secondDestination);
        }
    }
}

} // namespace yulin
