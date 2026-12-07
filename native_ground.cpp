#include "native_ground.hpp"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace yulin {

NativeGround::~NativeGround() { shutdown(); }

bool NativeGround::load(SDL_Renderer* renderer, const char* path) {
    shutdown();
    if (!renderer || !path) return false;
    SDL_Surface* surface = SDL_LoadBMP(path);
    if (!surface) return false;

    SDL_Surface* rgba = SDL_ConvertSurfaceFormat(surface, SDL_PIXELFORMAT_RGBA32, 0);
    if (!rgba) {
        SDL_FreeSurface(surface);
        return false;
    }
    sourceWidth_ = rgba->w;
    sourceHeight_ = rgba->h;
    sourcePixels_.resize(static_cast<std::size_t>(sourceWidth_) * sourceHeight_);
    for (int y = 0; y < sourceHeight_; ++y) {
        const auto* row = reinterpret_cast<const std::uint32_t*>(
            static_cast<const std::uint8_t*>(rgba->pixels) + y * rgba->pitch);
        std::memcpy(sourcePixels_.data() + static_cast<std::size_t>(y) * sourceWidth_,
                    row, static_cast<std::size_t>(sourceWidth_) * sizeof(std::uint32_t));
    }
    SDL_FreeSurface(rgba);

    texture_ = SDL_CreateTextureFromSurface(renderer, surface);
    SDL_FreeSurface(surface);
    if (!texture_) {
        sourcePixels_.clear();
        sourceWidth_ = sourceHeight_ = 0;
        return false;
    }
    textureWidth_ = sourceWidth_;
    textureHeight_ = sourceHeight_;
    SDL_SetTextureBlendMode(texture_, SDL_BLENDMODE_NONE);
    SDL_SetTextureScaleMode(texture_, SDL_ScaleModeLinear);
    return true;
}

void NativeGround::shutdown() {
    if (texture_) SDL_DestroyTexture(texture_);
    if (rasterTexture_) SDL_DestroyTexture(rasterTexture_);
    texture_ = nullptr;
    rasterTexture_ = nullptr;
    textureWidth_ = textureHeight_ = 0;
    rasterWidth_ = rasterHeight_ = 0;
    sourceWidth_ = sourceHeight_ = 0;
    sourcePixels_.clear();
    rasterPixels_.clear();
}

void NativeGround::render(SDL_Renderer* renderer, int width, int height, int horizon,
                          float worldX, float worldY, float yaw, float pitch, float fov) const {
    if (!renderer || sourcePixels_.empty() || sourceWidth_ <= 0 || sourceHeight_ <= 0 ||
        width <= 0 || height <= 0) return;

    (void)horizon;
    // 地面射線是 CPU 每像素工作；用 75% 內部解析度再由 SDL 線性放大，
    // 可減少約 44% 射線與材質取樣，同時保持世界座標投影與無裂縫結構。
    const int targetWidth = std::max(320, width * 3 / 4);
    const int targetHeight = std::max(180, height * 3 / 4);
    if (!rasterTexture_ || rasterWidth_ != targetWidth || rasterHeight_ != targetHeight) {
        if (rasterTexture_) SDL_DestroyTexture(rasterTexture_);
        rasterTexture_ = SDL_CreateTexture(renderer, SDL_PIXELFORMAT_RGBA32,
                                           SDL_TEXTUREACCESS_STREAMING, targetWidth, targetHeight);
        rasterWidth_ = targetWidth;
        rasterHeight_ = targetHeight;
        rasterPixels_.resize(static_cast<std::size_t>(targetWidth) * targetHeight);
        if (rasterTexture_) {
            // 未命中地面的像素保持 alpha=0，必須透出先前繪製的天空與雲朵。
            SDL_SetTextureBlendMode(rasterTexture_, SDL_BLENDMODE_BLEND);
            SDL_SetTextureScaleMode(rasterTexture_, SDL_ScaleModeLinear);
        }
    }
    if (!rasterTexture_) return;

    constexpr float cameraHeight = 1.75f;
    const float projection = static_cast<float>(rasterHeight_) * 0.46f;
    const float pitchCos = std::cos(pitch);
    const float pitchSin = std::sin(pitch);
    const float yawSin = std::sin(yaw);
    const float yawCos = std::cos(yaw);
    const float tanHalfFov = std::tan(fov * 0.5f);

    // 先讓天空背景透過；每個命中的像素再由 y=0 世界平面覆蓋。
    std::fill(rasterPixels_.begin(), rasterPixels_.end(), 0u);
    for (int py = 0; py < rasterHeight_; ++py) {
        const float cameraVertical = (rasterHeight_ * 0.5f - (static_cast<float>(py) + 0.5f)) / projection;
        for (int px = 0; px < rasterWidth_; ++px) {
            const float cameraLateral =
                (((static_cast<float>(px) + 0.5f) / rasterWidth_) * 2.0f - 1.0f) * tanHalfFov;

            // Camera-space ray: depth=1, lateral=right, vertical=up.
            // The vertical basis follows the same pitch convention as the other
            // native 3D modules, so ground intersection remains stable at steep angles.
            const float horizontalForward = pitchCos + cameraVertical * pitchSin;
            const float worldRayY = -pitchSin + cameraVertical * pitchCos;
            if (worldRayY >= -0.0001f) continue;
            const float horizontalRight = cameraLateral;
            const float distance = -cameraHeight / worldRayY;
            if (!std::isfinite(distance) || distance <= 0.0f || distance > 400.0f) continue;

            const float hitX = worldX + distance * (horizontalForward * yawSin + horizontalRight * yawCos);
            const float hitZ = worldY + distance * (-horizontalForward * yawCos + horizontalRight * yawSin);
            const float u = hitX / 100.0f - std::floor(hitX / 100.0f);
            const float v = hitZ / 60.0f - std::floor(hitZ / 60.0f);
            const int tx = std::clamp(static_cast<int>(u * sourceWidth_), 0, sourceWidth_ - 1);
            const int ty = std::clamp(static_cast<int>(v * sourceHeight_), 0, sourceHeight_ - 1);
            rasterPixels_[static_cast<std::size_t>(py) * rasterWidth_ + px] =
                sourcePixels_[static_cast<std::size_t>(ty) * sourceWidth_ + tx] | 0xFF000000u;
        }
    }

    void* pixels = nullptr;
    int pitchBytes = 0;
    if (SDL_LockTexture(rasterTexture_, nullptr, &pixels, &pitchBytes) == 0) {
        for (int y = 0; y < rasterHeight_; ++y) {
            std::memcpy(static_cast<std::uint8_t*>(pixels) + y * pitchBytes,
                        rasterPixels_.data() + static_cast<std::size_t>(y) * rasterWidth_,
                        static_cast<std::size_t>(rasterWidth_) * sizeof(std::uint32_t));
        }
        SDL_UnlockTexture(rasterTexture_);
        const SDL_Rect destination{0, 0, width, height};
        SDL_RenderCopy(renderer, rasterTexture_, nullptr, &destination);
    }
}

} // namespace yulin
