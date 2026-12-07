#include "native_ground.hpp"

#include <algorithm>
#include <cmath>
#include <vector>

namespace yulin {

NativeGround::~NativeGround() { shutdown(); }

bool NativeGround::load(SDL_Renderer* renderer, const char* path) {
    shutdown();
    if (!renderer || !path) return false;
    SDL_Surface* surface = SDL_LoadBMP(path);
    if (!surface) return false;
    // 先把草地 BMP 平鋪成一張較大的材質，再用世界座標連續取樣；
    // 不在每個相機格子重新從 0..1 開始，因此不會出現棋盤格接縫。
    constexpr int tileCount = 4;
    SDL_Surface* tiled = SDL_CreateRGBSurfaceWithFormat(
        0, surface->w * tileCount, surface->h * tileCount,
        surface->format->BitsPerPixel, surface->format->format);
    if (tiled) {
        SDL_Rect destination{0, 0, surface->w, surface->h};
        for (int y = 0; y < tileCount; ++y) {
            for (int x = 0; x < tileCount; ++x) {
                destination.x = x * surface->w;
                destination.y = y * surface->h;
                SDL_BlitSurface(surface, nullptr, tiled, &destination);
            }
        }
        texture_ = SDL_CreateTextureFromSurface(renderer, tiled);
        textureWidth_ = tiled->w;
        textureHeight_ = tiled->h;
        SDL_FreeSurface(tiled);
    } else {
        texture_ = SDL_CreateTextureFromSurface(renderer, surface);
        textureWidth_ = surface->w;
        textureHeight_ = surface->h;
    }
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
                          float worldX, float worldY, float yaw, float pitch, float fov) const {
    if (!renderer || !texture_ || width <= 0 || height <= 0) return;
    const float projection = static_cast<float>(height) * 0.46f;
    const float cameraHeight = 1.75f;
    const float pitchCos = std::cos(pitch);
    const float pitchSin = std::sin(pitch);
    constexpr int rows = 36;
    constexpr int columns = 40;
    // 避免相機自身落在最前端三角形內，造成極端俯視時的投影翻折。
    constexpr float nearDepth = 0.18f;
    constexpr float farDepth = 180.0f;
    constexpr float maxSlope = 2.40f;
    constexpr float cameraNearClip = 0.08f;

    // 先填滿地面應有的畫面區域；投影格網在極端俯視角下若有
    // sub-pixel 間隙，不會露出 SDL 清除色形成黑色碎塊。
    SDL_SetRenderDrawColor(renderer, 68, 103, 52, 255);
    (void)horizon;
    const int groundStart = std::clamp(
        static_cast<int>(height * 0.5f - projection * std::tan(pitch)), 0, height);
    SDL_Rect groundBase{0, groundStart, width, height - groundStart};
    SDL_RenderFillRect(renderer, &groundBase);
    // 視錐最外側可能沒有落在有限格網內，使用同一張平鋪地面材質
    // 填滿裁剪區，而不是露出綠色底色形成梯形破圖。
    SDL_RenderCopy(renderer, texture_, nullptr, &groundBase);

    std::vector<SDL_Vertex> vertices;
    std::vector<int> indices;
    vertices.reserve(rows * columns * 4);
    indices.reserve(rows * columns * 6);

    // 以相機前方的世界空間深度建立地形格網；每格是真正的 3D 四邊形。
    for (int row = rows - 1; row >= 0; --row) {
        const float t0 = static_cast<float>(row) / rows;
        const float t1 = static_cast<float>(row + 1) / rows;
        const float depth0 = nearDepth * std::pow(farDepth / nearDepth, t0);
        const float depth1 = nearDepth * std::pow(farDepth / nearDepth, t1);
        for (int column = 0; column < columns; ++column) {
            const float side0 = (static_cast<float>(column) / columns - 0.5f) * 2.0f;
            const float side1 = (static_cast<float>(column + 1) / columns - 0.5f) * 2.0f;
            // 四個角必須使用各自所在深度的 lateral；舊版本把 far row
            // 的 lateral1 用在 near row，會把四邊形扭曲成碎裂三角形。
            const float lateralNear0 = side0 * depth0 * maxSlope;
            const float lateralNear1 = side1 * depth0 * maxSlope;
            const float lateralFar1 = side1 * depth1 * maxSlope;
            const float lateralFar0 = side0 * depth1 * maxSlope;
            const float wx[4] = {
                worldX + std::sin(yaw) * depth0 + std::cos(yaw) * lateralNear0,
                worldX + std::sin(yaw) * depth0 + std::cos(yaw) * lateralNear1,
                worldX + std::sin(yaw) * depth1 + std::cos(yaw) * lateralFar1,
                worldX + std::sin(yaw) * depth1 + std::cos(yaw) * lateralFar0};
            const float wy[4] = {
                worldY - std::cos(yaw) * depth0 + std::sin(yaw) * lateralNear0,
                worldY - std::cos(yaw) * depth0 + std::sin(yaw) * lateralNear1,
                worldY - std::cos(yaw) * depth1 + std::sin(yaw) * lateralFar1,
                worldY - std::cos(yaw) * depth1 + std::sin(yaw) * lateralFar0};
            const float depth[4] = {depth0, depth0, depth1, depth1};
            const float lateral[4] = {lateralNear0, lateralNear1, lateralFar1, lateralFar0};
            const float viewDepth[4] = {
                depth0 * pitchCos + cameraHeight * pitchSin,
                depth0 * pitchCos + cameraHeight * pitchSin,
                depth1 * pitchCos + cameraHeight * pitchSin,
                depth1 * pitchCos + cameraHeight * pitchSin};
            bool inFrontOfCamera = true;
            for (const float value : viewDepth) {
                if (value <= cameraNearClip) { inFrontOfCamera = false; break; }
            }
            if (!inFrontOfCamera) continue;
            const int base = static_cast<int>(vertices.size());
            for (int i = 0; i < 4; ++i) {
                // 地面採用連續的世界座標平面；不再把每個獨立格的高度
                // 擾動投影成不共面的三角形，避免俯視時產生綠色裂縫／突塊。
                constexpr float h = 0.0f;
                const float viewDepth = depth[i] * pitchCos + (cameraHeight - h) * pitchSin;
                const float viewVertical = depth[i] * pitchSin - (cameraHeight - h) * pitchCos;
                const float screenX = width * 0.5f + lateral[i] / viewDepth / std::tan(fov * 0.5f) * width * 0.5f;
                const float screenY = height * 0.5f - projection * viewVertical / viewDepth;
                SDL_Vertex vertex{};
                vertex.position = {screenX, screenY};
                vertex.color = {255, 255, 255, 255};
                // 每個格使用連續的 0..1 UV。世界座標直接 wrap 到 0..1
                // 時，跨過 0/1 邊界會被 SDL2 走最長路徑插值，造成拉絲破圖。
                vertex.tex_coord = {std::clamp(wx[i] / 100.0f, 0.0f, 1.0f),
                                    std::clamp(wy[i] / 60.0f, 0.0f, 1.0f)};
                vertices.push_back(vertex);
            }
            indices.insert(indices.end(), {base, base + 1, base + 2, base, base + 2, base + 3});
        }
    }
    SDL_RenderGeometry(renderer, texture_, vertices.data(), static_cast<int>(vertices.size()),
                       indices.data(), static_cast<int>(indices.size()));
}

} // namespace yulin
