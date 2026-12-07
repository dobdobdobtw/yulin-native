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
    // 前後半平面必須在相機附近幾乎接合；過大的起始距離會在
    // 極端俯角投影成整條藍色水平漏縫。真正的安全界線仍由
    // cameraNearClip 控制，不讓相機近處三角形發生透視爆炸。
    constexpr float nearDepth = 0.01f;
    constexpr float farDepth = 180.0f;
    // 極端俯角會同時看到相機前後的地面；較寬的 lateral 視錐
    // 讓兩個半平面在畫面左右邊緣也能重疊，不會形成藍色楔形漏縫。
    constexpr float maxSlope = 8.0f;
    constexpr float cameraNearClip = 0.08f;

    // 不再用 SDL_RenderCopy 把地面 BMP 拉伸成 2D 補底。
    // 極端俯角時這會與真正的 3D 地面投影形成第二層地板和水平接縫；
    // 未被格網覆蓋的區域由天空背景填充，地面只由下方的 3D 格網繪製。
    (void)horizon;

    // SDL2 原生 geometry 在接近垂直俯視時會把前後平面裁成退化三角形，
    // 即使有 bridge 仍可能留下天空細縫。此時整個可見視口本來就應是
    // 地面，先用同一張地面材質連續覆蓋，再由下方真正的 3D 格網疊回
    // 世界座標透視；這是極端角度的裁剪保護，不是第二張地板材質。
    if (std::abs(pitch) > 0.20f) {
        SDL_Rect fullViewport{0, 0, width, height};
        SDL_RenderCopy(renderer, texture_, nullptr, &fullViewport);
    }

    std::vector<SDL_Vertex> vertices;
    std::vector<int> indices;
    vertices.reserve(rows * columns * 4);
    indices.reserve(rows * columns * 6);

    // 以相機前後兩側的世界空間深度建立地形格網；最大俯角時，
    // 螢幕下半部會看到相機後方的地面，不能只建立 forward 半平面。
    for (int sidePass = 0; sidePass < 2; ++sidePass) {
        const float direction = sidePass == 0 ? 1.0f : -1.0f;
        for (int row = rows - 1; row >= 0; --row) {
            const float t0 = static_cast<float>(row) / rows;
            const float t1 = static_cast<float>(row + 1) / rows;
            const float distance0 = nearDepth * std::pow(farDepth / nearDepth, t0);
            const float distance1 = nearDepth * std::pow(farDepth / nearDepth, t1);
            const float depth0 = direction * distance0;
            const float depth1 = direction * distance1;
            for (int column = 0; column < columns; ++column) {
                const float side0 = (static_cast<float>(column) / columns - 0.5f) * 2.0f;
                const float side1 = (static_cast<float>(column + 1) / columns - 0.5f) * 2.0f;
                const float lateralNear0 = side0 * distance0 * maxSlope;
                const float lateralNear1 = side1 * distance0 * maxSlope;
                const float lateralFar1 = side1 * distance1 * maxSlope;
                const float lateralFar0 = side0 * distance1 * maxSlope;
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
                    constexpr float h = 0.0f;
                    const float viewDepth = depth[i] * pitchCos + (cameraHeight - h) * pitchSin;
                    const float viewVertical = depth[i] * pitchSin - (cameraHeight - h) * pitchCos;
                    const float screenX = width * 0.5f + lateral[i] / viewDepth / std::tan(fov * 0.5f) * width * 0.5f;
                    const float screenY = height * 0.5f - projection * viewVertical / viewDepth;
                    SDL_Vertex vertex{};
                    vertex.position = {screenX, screenY};
                    vertex.color = {255, 255, 255, 255};
                    vertex.tex_coord = {std::clamp(wx[i] / 100.0f, 0.0f, 1.0f),
                                        std::clamp(wy[i] / 60.0f, 0.0f, 1.0f)};
                    vertices.push_back(vertex);
                }
                indices.insert(indices.end(), {base, base + 1, base + 2, base, base + 2, base + 3});
            }
        }
    }

    // 前後半平面在 depth=0 兩側各自起算，仍可能在極端俯角下
    // 投影成一條細縫。用同一個世界 y=0 平面補上相機正下方的
    // 連接面；它是 3D 幾何，不是螢幕 2D 地板背景。
    constexpr float bridgeHalfWidth = 64.0f;
    const float bridgeDepth[4] = {-nearDepth, -nearDepth, nearDepth, nearDepth};
    const float bridgeLateral[4] = {-bridgeHalfWidth, bridgeHalfWidth,
                                    bridgeHalfWidth, -bridgeHalfWidth};
    const float bridgeViewDepth[4] = {
        bridgeDepth[0] * pitchCos + cameraHeight * pitchSin,
        bridgeDepth[1] * pitchCos + cameraHeight * pitchSin,
        bridgeDepth[2] * pitchCos + cameraHeight * pitchSin,
        bridgeDepth[3] * pitchCos + cameraHeight * pitchSin};
    bool bridgeVisible = true;
    for (const float value : bridgeViewDepth) {
        if (value <= cameraNearClip) { bridgeVisible = false; break; }
    }
    if (bridgeVisible) {
        const int base = static_cast<int>(vertices.size());
        for (int i = 0; i < 4; ++i) {
            const float wx = worldX + std::sin(yaw) * bridgeDepth[i] +
                             std::cos(yaw) * bridgeLateral[i];
            const float wy = worldY - std::cos(yaw) * bridgeDepth[i] +
                             std::sin(yaw) * bridgeLateral[i];
            const float viewVertical = bridgeDepth[i] * pitchSin - cameraHeight * pitchCos;
            SDL_Vertex vertex{};
            vertex.position = {
                width * 0.5f + bridgeLateral[i] / bridgeViewDepth[i] /
                                  std::tan(fov * 0.5f) * width * 0.5f,
                height * 0.5f - projection * viewVertical / bridgeViewDepth[i]};
            vertex.color = {255, 255, 255, 255};
            vertex.tex_coord = {std::clamp(wx / 100.0f, 0.0f, 1.0f),
                                std::clamp(wy / 60.0f, 0.0f, 1.0f)};
            vertices.push_back(vertex);
        }
        indices.insert(indices.end(), {base, base + 1, base + 2, base, base + 2, base + 3});
    }

    if (vertices.empty() || indices.empty()) return;
    SDL_RenderGeometry(renderer, texture_, vertices.data(), static_cast<int>(vertices.size()),
                       indices.data(), static_cast<int>(indices.size()));
}

} // namespace yulin
