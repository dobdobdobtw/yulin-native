#include <SDL2/SDL.h>
#include "native_city.hpp"
#include "native_crowd.hpp"
#include "native_dialogue.hpp"
#include "native_gameplay.hpp"
#include "native_ground.hpp"
#include "native_houses.hpp"
#include "native_model.hpp"
#include "native_sky.hpp"
#ifdef _WIN32
#include <windows.h>
#endif
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <random>
#include <string>
#include <vector>

namespace yulin {

struct Vec2 { int x{}; int y{}; };

class NativeGame {
public:
    static constexpr int W = NativeCity::Width;
    static constexpr int H = NativeCity::Height;
    static constexpr int Cell = 28;

    NativeGame() : rng_(1337) {
        simulation_.reset(20261203);
    }

    ~NativeGame() { shutdown(); }

    bool init() {
        if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_TIMER) != 0) {
            std::cerr << "SDL_Init failed: " << SDL_GetError() << '\n';
            return false;
        }
        SDL_SetHint(SDL_HINT_RENDER_SCALE_QUALITY, "1");
        // 效能測試模式：不讓 SDL2 先被固定 60 FPS 的 VSync 卡住。
        SDL_SetHint(SDL_HINT_RENDER_VSYNC, "0");
        window_ = SDL_CreateWindow(
            "御臨天下 | C++ SDL2 Native Engine",
            SDL_WINDOWPOS_CENTERED, SDL_WINDOWPOS_CENTERED, 1280, 720,
            SDL_WINDOW_SHOWN | SDL_WINDOW_RESIZABLE);
        if (!window_) {
            std::cerr << "SDL_CreateWindow failed: " << SDL_GetError() << '\n';
            return false;
        }
        renderer_ = SDL_CreateRenderer(window_, -1, SDL_RENDERER_ACCELERATED);
        if (!renderer_) renderer_ = SDL_CreateRenderer(window_, -1, SDL_RENDERER_SOFTWARE);
        if (!renderer_) {
            std::cerr << "SDL_CreateRenderer failed: " << SDL_GetError() << '\n';
            return false;
        }
        SDL_SetRenderDrawBlendMode(renderer_, SDL_BLENDMODE_BLEND);
        if (!sky_.load(renderer_, "assets/sky_realistic.bmp")) {
            std::cerr << "NativeSky asset unavailable; using procedural fallback: " << SDL_GetError() << '\n';
        }
        if (!ground_.load(renderer_, "assets/ground_realistic.bmp")) {
            std::cerr << "NativeGround asset unavailable; using plain fallback: " << SDL_GetError() << '\n';
        }
        // 低面數版本曾以跳面方式抽樣，會留下大量空洞而看起來像草。
        // 改用完整連續三角形網格，保留正常的人體輪廓。
        if (!npcModel_.loadObj(renderer_, "assets/npc_citizen_textured.obj", "assets/npc_citizen_color.bmp")) {
            std::cerr << "NativeModel asset unavailable; NPC model fallback enabled.\n";
        }
        if (!npcModel_.loadAnimation("assets/npc_citizen_idle.anim", false)) {
            std::cerr << "NPC idle animation unavailable; using native fallback pose.\n";
        }
        if (!npcModel_.loadAnimation("assets/npc_citizen_walk.anim", true)) {
            std::cerr << "NPC walk animation unavailable; using native fallback pose.\n";
        }
        if (!dialogue_.load(renderer_)) {
            std::cerr << "NativeDialogue assets unavailable; thought bubbles will be blank.\n";
        }
        // 先讓視窗取得正常鍵盤焦點；點擊視窗後才捕捉滑鼠，避免 Windows 啟動時鍵盤輸入被搶走。
        SDL_SetRelativeMouseMode(SDL_TRUE);
        SDL_ShowCursor(SDL_DISABLE);
        SDL_RaiseWindow(window_);
        return true;
    }

    void run() {
        if (!init()) return;
        bool running = true;
        std::uint64_t last = SDL_GetTicks64();
        std::uint64_t simulationClock = last;
        while (running) {
            SDL_Event event{};
            while (SDL_PollEvent(&event)) {
                if (event.type == SDL_QUIT) running = false;
                if (event.type == SDL_KEYDOWN) {
                    keys_[event.key.keysym.scancode] = true;
                    setMovementKey(event.key.keysym.sym, true);
                    if (event.key.repeat == 0) handleKey(event.key.keysym.sym, running);
                }
                if (event.type == SDL_KEYUP) {
                    keys_[event.key.keysym.scancode] = false;
                    setMovementKey(event.key.keysym.sym, false);
                }
                if (event.type == SDL_MOUSEMOTION && SDL_GetRelativeMouseMode()) {
                    yaw_ += static_cast<float>(event.motion.xrel) * 0.0035f;
                    // 上下可從接近直上看到接近直下，總垂直視角約 172 度；
                    // 保留極小安全邊界，避免投影在正上／正下時出現奇異翻轉。
                    pitch_ = std::clamp(pitch_ + static_cast<float>(event.motion.yrel) * 0.0028f, -1.50f, 1.50f);
                }
                if (event.type == SDL_MOUSEBUTTONDOWN && event.button.button == SDL_BUTTON_LEFT) {
                    if (!SDL_GetRelativeMouseMode()) {
                        SDL_SetRelativeMouseMode(SDL_TRUE);
                        SDL_ShowCursor(SDL_DISABLE);
                    }
                    else swingSword();
                }
                if (event.type == SDL_WINDOWEVENT && event.window.event == SDL_WINDOWEVENT_FOCUS_LOST) {
                    keys_.fill(false);
                    moveW_ = moveA_ = moveS_ = moveD_ = false;
                    SDL_SetRelativeMouseMode(SDL_FALSE);
                    SDL_ShowCursor(SDL_ENABLE);
                }
                if (event.type == SDL_WINDOWEVENT && event.window.event == SDL_WINDOWEVENT_FOCUS_GAINED) {
                    SDL_SetRelativeMouseMode(SDL_TRUE);
                    SDL_ShowCursor(SDL_DISABLE);
                }
            }
            const auto now = SDL_GetTicks64();
            const float dt = std::min(0.1f, static_cast<float>(now - last) / 1000.0f);
            last = now;
            moveContinuous(dt);
            crowd_.tick(dt, {static_cast<int>(std::round(worldX_)), static_cast<int>(std::round(worldY_))}, city_);
            if (jumpTimer_ > 0) jumpTimer_ = std::max(0.0f, jumpTimer_ - dt);
            if (slashTimer_ > 0) slashTimer_ = std::max(0.0f, slashTimer_ - dt);
            if (now - simulationClock >= 220) {
                simulate();
                simulationClock = now;
            }
            render(dt);
        }
        shutdown();
    }

private:
    SDL_Window* window_{nullptr};
    SDL_Renderer* renderer_{nullptr};
    Vec2 emperor_{15, 7};
    int day_{1};
    int turn_{0};
    int stability_{82};
    std::string notice_{"陛下，歡迎回到皇城。"};
    std::array<bool, SDL_NUM_SCANCODES> keys_{};
    float worldX_{15.0f};
    float worldY_{7.0f};
    float yaw_{0.0f};
    float pitch_{0.0f};
    float jumpTimer_{0.0f};
    float slashTimer_{0.0f};
    bool swordDrawn_{false};
    bool moveW_{false};
    bool moveA_{false};
    bool moveS_{false};
    bool moveD_{false};
    std::mt19937 rng_;
    NativeCity city_;
    NativeCrowd crowd_;
    ImperialSimulation simulation_;
    NativeSky sky_;
    NativeGround ground_;
    NativeHouses houses_;
    NativeModel npcModel_;
    NativeDialogue dialogue_;

    void shutdown() {
        ground_.shutdown();
        sky_.shutdown();
        npcModel_.shutdown();
        if (renderer_) SDL_DestroyRenderer(renderer_);
        if (window_) SDL_DestroyWindow(window_);
        renderer_ = nullptr;
        window_ = nullptr;
        SDL_Quit();
    }

    bool inside(Vec2 p) const { return city_.isInside({p.x, p.y}); }
    bool building(Vec2 p) const { return city_.isBlocked({p.x, p.y}); }
    NativeNpc* nearestNpc(int maxDistance = 6) {
        return crowd_.nearest({emperor_.x, emperor_.y}, maxDistance);
    }

    void handleKey(SDL_Keycode key, bool& running) {
        if (key == SDLK_q) { running = false; return; }
        if (key == SDLK_ESCAPE) {
            SDL_SetRelativeMouseMode(SDL_GetRelativeMouseMode() ? SDL_FALSE : SDL_TRUE);
            SDL_ShowCursor(SDL_GetRelativeMouseMode() ? SDL_DISABLE : SDL_ENABLE);
            notice_ = SDL_GetRelativeMouseMode() ? "已返回皇帝視角，滑鼠可轉頭。" : "已暫停視角，按 Esc 或點擊視窗返回。";
            return;
        }
        if (key == SDLK_SPACE) {
            if (jumpTimer_ <= 0) { jumpTimer_ = 0.48f; notice_ = "陛下躍身而起。"; }
        } else if (key == SDLK_1) {
            swordDrawn_ = !swordDrawn_;
            notice_ = swordDrawn_ ? "天子劍已出鞘。" : "天子劍已收鞘。";
        } else if (key == SDLK_e || key == SDLK_t) talk();
        else if (key == SDLK_o) order();
        else if (key == SDLK_r) raid();
        else if (key == SDLK_5) buildCommand(BuildingId::Market);
        else if (key == SDLK_6) policyCommand("relief");
        else if (key == SDLK_7) advanceCommand();
        else if (key == SDLK_8) eventCommand(0);
        else if (key == SDLK_9) eventCommand(1);
        else if (key == SDLK_f) interact();
    }

    void setMovementKey(SDL_Keycode key, bool down) {
        if (key == SDLK_w) moveW_ = down;
        else if (key == SDLK_a) moveA_ = down;
        else if (key == SDLK_s) moveS_ = down;
        else if (key == SDLK_d) moveD_ = down;
    }

    static bool nativeKeyDown(int virtualKey) {
#ifdef _WIN32
        return (GetAsyncKeyState(virtualKey) & 0x8000) != 0;
#else
        (void)virtualKey;
        return false;
#endif
    }

    void swingSword() {
        if (!swordDrawn_) { notice_ = "請先按 1 拔出天子劍。"; return; }
        if (slashTimer_ > 0) return;
        slashTimer_ = 0.32f;
        notice_ = "陛下揮劍！";
    }

    void moveContinuous(float dt) {
        const Uint8* keyboard = SDL_GetKeyboardState(nullptr);
        const bool forward = nativeKeyDown('W') || moveW_ || keys_[SDL_SCANCODE_W] || keys_[SDL_SCANCODE_UP] || keyboard[SDL_SCANCODE_W] || keyboard[SDL_SCANCODE_UP];
        const bool backward = nativeKeyDown('S') || moveS_ || keys_[SDL_SCANCODE_S] || keys_[SDL_SCANCODE_DOWN] || keyboard[SDL_SCANCODE_S] || keyboard[SDL_SCANCODE_DOWN];
        const bool left = nativeKeyDown('A') || moveA_ || keys_[SDL_SCANCODE_A] || keys_[SDL_SCANCODE_LEFT] || keyboard[SDL_SCANCODE_A] || keyboard[SDL_SCANCODE_LEFT];
        const bool right = nativeKeyDown('D') || moveD_ || keys_[SDL_SCANCODE_D] || keys_[SDL_SCANCODE_RIGHT] || keyboard[SDL_SCANCODE_D] || keyboard[SDL_SCANCODE_RIGHT];
        const float inputForward = static_cast<float>(forward) - static_cast<float>(backward);
        const float inputSide = static_cast<float>(right) - static_cast<float>(left);
        const float length = std::sqrt(inputForward * inputForward + inputSide * inputSide);
        if (length < 0.01f) return;
        const float run = (keys_[SDL_SCANCODE_LSHIFT] || keys_[SDL_SCANCODE_RSHIFT] || keyboard[SDL_SCANCODE_LSHIFT] || keyboard[SDL_SCANCODE_RSHIFT]) ? 1.7f : 1.0f;
        // worldX_/worldY_ 使用地圖格數，不是像素；不可再除以 Cell，否則移動會幾乎停住。
        const float speed = 4.2f * run * dt;
        const float forwardX = std::sin(yaw_);
        const float forwardY = -std::cos(yaw_);
        const float rightX = std::cos(yaw_);
        const float rightY = std::sin(yaw_);
        const float dx = (forwardX * inputForward + rightX * inputSide) / length * speed;
        const float dy = (forwardY * inputForward + rightY * inputSide) / length * speed;
        float nextX = std::clamp(worldX_ + dx, 1.1f, static_cast<float>(W - 2) - 0.1f);
        float nextY = std::clamp(worldY_ + dy, 1.1f, static_cast<float>(H - 2) - 0.1f);
        // 玩家沿行進方向會把 NPC 擠開，而不是被 NPC 彈回或穿透人物。
        crowd_.pushAsideByPlayer(nextX, nextY, dx, dy, 0.58f);
        houses_.resolvePlayerCollision(nextX, nextY, 0.32f);
        nextX = std::clamp(nextX, 1.1f, static_cast<float>(W - 2) - 0.1f);
        nextY = std::clamp(nextY, 1.1f, static_cast<float>(H - 2) - 0.1f);
        Vec2 cell{static_cast<int>(std::round(nextX)), static_cast<int>(std::round(nextY))};
        worldX_ = nextX; worldY_ = nextY; emperor_ = cell; notice_ = "陛下正在開放大地上巡視皇城。";
    }

    void move(Vec2 delta) {
        Vec2 next{emperor_.x + delta.x, emperor_.y + delta.y};
        if (!inside(next)) { notice_ = "已到達開放地表邊界。"; return; }
        emperor_ = next;
        notice_ = "陛下正在巡視皇城。";
    }

    void talk() {
        NativeNpc* npc = nearestNpc(3);
        if (!npc) { notice_ = "附近沒有可交談的人。"; return; }
        npc->mood = std::min(100, npc->mood + 8);
        notice_ = npc->name + npc->title + "跪拜：陛下萬安！";
    }

    void order() {
        crowd_.orderNearest({emperor_.x, emperor_.y}, notice_);
    }

    void raid() {
        crowd_.raid(notice_);
        if (notice_.find("安定提升") != std::string::npos) stability_ = std::min(100, stability_ + 8);
    }

    void interact() {
        NativeNpc* npc = nearestNpc(3);
        if (!npc) { notice_ = "皇帝面前空無一人。"; return; }
        stability_ = std::min(100, stability_ + 2);
        notice_ = npc->name + "稟報：百姓盼望陛下親自巡視城門。";
    }

    void buildCommand(BuildingId id) {
        std::string result;
        simulation_.build(id, result);
        stability_ = simulation_.state().morale;
        notice_ = result;
    }

    void policyCommand(const std::string& id) {
        std::string result;
        simulation_.applyPolicy(id, result);
        stability_ = simulation_.state().morale;
        notice_ = result;
    }

    void advanceCommand() {
        std::string result;
        simulation_.advanceSeason(result);
        stability_ = simulation_.state().morale;
        notice_ = result;
    }

    void eventCommand(std::size_t option) {
        std::string result;
        simulation_.chooseEvent(option, result);
        stability_ = simulation_.state().morale;
        notice_ = result;
    }

    void simulate() {
        simulation_.tick(0.22f);
        stability_ = simulation_.state().morale;
        ++turn_; if (turn_ % 80 == 0) ++day_;
    }

    SDL_Rect cellRect(Vec2 p) const { return {48 + p.x * Cell, 118 + p.y * Cell, Cell, Cell}; }
    void color(Uint8 r, Uint8 g, Uint8 b, Uint8 a = 255) { SDL_SetRenderDrawColor(renderer_, r, g, b, a); }
    void fill(SDL_Rect rect, Uint8 r, Uint8 g, Uint8 b, Uint8 a = 255) { color(r, g, b, a); SDL_RenderFillRect(renderer_, &rect); }

    void renderCourtHud(int width, int height) {
        const auto& state = simulation_.state();
        const int panelW = 274;
        const int panelX = width - panelW - 24;
        fill({panelX, 20, panelW, 150}, 9, 16, 27, 225);
        color(210, 169, 70, 230);
        SDL_Rect outline{panelX, 20, panelW, 150};
        SDL_RenderDrawRect(renderer_, &outline);

        const int values[] = {std::clamp(state.gold, 0, 5000), state.morale, state.army, state.culture};
        const Uint8 colors[][3] = {{224, 174, 58}, {74, 181, 111}, {89, 137, 219}, {178, 106, 211}};
        for (int i = 0; i < 4; ++i) {
            const int y = 43 + i * 28;
            fill({panelX + 18, y, 230, 13}, 29, 38, 51, 255);
            const int maxValue = i == 0 ? 5000 : 100;
            const int bar = std::clamp(values[i] * 230 / maxValue, 2, 230);
            fill({panelX + 18, y, bar, 13}, colors[i][0], colors[i][1], colors[i][2], 245);
            fill({panelX + 18 + bar, y, 2, 13}, 245, 235, 190, 220);
        }
        const int seasonColor = static_cast<int>(state.season) * 42;
        fill({panelX + 18, 154, 52, 6}, 210, static_cast<Uint8>(120 + seasonColor), 60, 255);
        fill({panelX + 80, 154, std::min(150, state.turn * 12), 6}, 100, 155, 196, 255);
        if (state.pendingEvent >= 0) {
            fill({panelX + 238, 42, 18, 118}, 190, 45, 45, 235);
            fill({panelX + 242, 48, 10, 20}, 255, 220, 110, 255);
        }

        const int stripY = height - 82;
        fill({width - 330, stripY, 306, 28}, 8, 14, 24, 220);
        const Uint8 commandColors[][3] = {{224, 174, 58}, {74, 181, 111}, {89, 137, 219}, {178, 106, 211}, {210, 75, 65}};
        for (int i = 0; i < 5; ++i) fill({width - 316 + i * 59, stripY + 8, 42, 10}, commandColors[i][0], commandColors[i][1], commandColors[i][2], 230);
    }

    static std::array<Uint8, 7> glyph(char ch) {
        switch (ch) {
            case 'A': return {0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11};
            case 'B': return {0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E};
            case 'C': return {0x0F, 0x10, 0x10, 0x10, 0x10, 0x10, 0x0F};
            case 'D': return {0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E};
            case 'E': return {0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F};
            case 'F': return {0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10};
            case 'G': return {0x0F, 0x10, 0x10, 0x17, 0x11, 0x11, 0x0F};
            case 'I': return {0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x1F};
            case 'K': return {0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11};
            case 'L': return {0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F};
            case 'N': return {0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11};
            case 'O': return {0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E};
            case 'P': return {0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10};
            case 'R': return {0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11};
            case 'S': return {0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E};
            case 'T': return {0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04};
            case 'U': return {0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E};
            case 'W': return {0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11};
            case 'Y': return {0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04};
            case '0': return {0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E};
            case '1': return {0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E};
            case '2': return {0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F};
            case '3': return {0x1E, 0x01, 0x01, 0x0E, 0x01, 0x01, 0x1E};
            case '4': return {0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02};
            case '5': return {0x1F, 0x10, 0x10, 0x1E, 0x01, 0x01, 0x1E};
            case '6': return {0x0E, 0x10, 0x10, 0x1E, 0x11, 0x11, 0x0E};
            case '7': return {0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08};
            case '8': return {0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E};
            case '9': return {0x0E, 0x11, 0x11, 0x0F, 0x01, 0x01, 0x0E};
            default: return {0, 0, 0, 0, 0, 0, 0};
        }
    }

    void drawTinyText(int x, int y, const std::string& text, int scale, Uint8 r, Uint8 g, Uint8 b) {
        color(r, g, b, 255);
        int cursor = x;
        for (char ch : text) {
            if (ch == ' ') { cursor += 4 * scale; continue; }
            const auto rows = glyph(ch);
            for (int row = 0; row < 7; ++row) {
                for (int bit = 0; bit < 5; ++bit) {
                    if ((rows[row] & (1u << (4 - bit))) != 0) {
                        SDL_Rect pixel{cursor + bit * scale, y + row * scale, scale, scale};
                        SDL_RenderFillRect(renderer_, &pixel);
                    }
                }
            }
            cursor += 6 * scale;
        }
    }

    void render(float /*dt*/) {
        int width = 1280, height = 720;
        SDL_GetWindowSize(window_, &width, &height);
        const float fov = 1.12f;
        const int horizon = height / 2 - static_cast<int>(pitch_ * height * 0.34f);
        const float sceneTime = static_cast<float>(SDL_GetTicks64()) / 1000.0f;
        color(13, 22, 39); SDL_RenderClear(renderer_);
        sky_.render(renderer_, width, height, horizon, worldX_, worldY_, yaw_, pitch_, fov, sceneTime);
        // 地面是以世界座標建立的 3D 格網，不再把整張 BMP 當成固定 2D 背景。
        // 皇帝移動與轉身時，深度、透視、地形起伏和材質 UV 都會正確更新。
        ground_.render(renderer_, width, height, horizon, worldX_, worldY_, yaw_, pitch_, fov);
        houses_.render(renderer_, width, height, horizon, worldX_, worldY_, yaw_, fov);

        // 300 名 NPC 的 AI 全部保留，但完整材質模型只交給最近的一批角色。
        // SDL2 原生渲染器是單執行緒提交；若 300 人同時展開 4,851 面，
        // 會讓一個 CPU 核心排隊、GPU 反而等待。遠處角色不值得消耗同等幾何細節。
        std::vector<const NativeNpc*> detailedNpcs;
        detailedNpcs.reserve(crowd_.all().size());
        for (const auto& candidate : crowd_.all()) if (candidate.alive) {
            const float candidateDx = candidate.worldX - worldX_;
            const float candidateDy = candidate.worldZ - worldY_;
            const float candidateDistance = std::sqrt(candidateDx * candidateDx + candidateDy * candidateDy);
            float candidateRelative = std::atan2(candidateDx, -candidateDy) - yaw_;
            while (candidateRelative > 3.1415926f) candidateRelative -= 6.2831852f;
            while (candidateRelative < -3.1415926f) candidateRelative += 6.2831852f;
            if (candidateDistance < 0.35f || candidateDistance > 28.0f ||
                std::abs(candidateRelative) > fov * 0.58f) continue;
            detailedNpcs.push_back(&candidate);
        }
        std::sort(detailedNpcs.begin(), detailedNpcs.end(), [&](const NativeNpc* a, const NativeNpc* b) {
            const float adx = a->worldX - worldX_;
            const float ady = a->worldZ - worldY_;
            const float bdx = b->worldX - worldX_;
            const float bdy = b->worldZ - worldY_;
            return adx * adx + ady * ady < bdx * bdx + bdy * bdy;
        });
        constexpr std::size_t MaxDetailedNpcModels = 72;
        if (detailedNpcs.size() > MaxDetailedNpcModels) detailedNpcs.resize(MaxDetailedNpcModels);

        for (const NativeNpc* npcPointer : detailedNpcs) {
            const auto& npc = *npcPointer;
            const float dx = npc.worldX - worldX_;
            const float dy = npc.worldZ - worldY_;
            const float distance = std::sqrt(dx * dx + dy * dy);
            float relative = std::atan2(dx, -dy) - yaw_;
            while (relative > 3.1415926f) relative -= 6.2831852f;
            while (relative < -3.1415926f) relative += 6.2831852f;
            if (distance < 0.35f || std::abs(relative) > fov * 0.58f) continue;
            const int sx = width / 2 + static_cast<int>(std::tan(relative) / std::tan(fov / 2.0f) * width / 2.0f);
            const int size = std::clamp(static_cast<int>(230.0f / distance), 14, 132);
            const int groundY = std::clamp(horizon + static_cast<int>(height * 0.44f / std::max(0.8f, distance)), horizon + 8, height - 92);
            const int topY = groundY - size;
            if (sx < -size || sx > width + size || topY > height) continue;
            const bool seekingEmperor = std::abs(npc.goal.x - static_cast<int>(std::round(worldX_))) <= 1 &&
                                         std::abs(npc.goal.z - static_cast<int>(std::round(worldY_))) <= 1;
            // 正在移動時優先播放走路；只有停下來面見陛下才做抬手思考動作。
            const int animationMode = npc.walking ? 2 : (npc.energy < 0.25f ? 3 : seekingEmperor ? 1 : 0);
            // 先畫落地陰影，再畫真正的 3D 三角形角色模型；腳底固定落在地面投影線上。
            const int bodyWidth = std::max(8, size / 2);
            const int bodyLeft = sx - bodyWidth / 2;
            const int headSize = std::max(5, size / 5);
            fill({sx - size / 3, groundY - 3, size * 2 / 3, 5}, 18, 24, 17, 130);
            npcModel_.render(renderer_, width, height, horizon, fov, worldX_, worldY_, yaw_, pitch_,
                             npc.worldX, npc.worldZ, npc.facingYaw, 255, 255, 255,
                             animationMode, npc.animationTime + static_cast<float>(npc.brainSeed % 31u) * 0.13f);
            (void)bodyLeft;
            (void)headSize;
            fill({sx - size / 4, topY - 5, std::max(7, size / 2), 4}, 25, 25, 25, 230);
            fill({sx - size / 4, topY - 5, std::max(1, size * npc.hp / 200), 4}, 210, 65, 55, 245);

            // 近距離 NPC 顯示自己的中文 AI 思考，不顯示內部編碼。
            if (distance < 9.0f && size >= 18) {
                int dialogueIndex = 5;
                if (npc.energy < 0.25f) dialogueIndex = 2;
                else if (npc.kind == NpcKind::Rebel) dialogueIndex = 6;
                else if (seekingEmperor) dialogueIndex = 1;
                else if (npc.kind == NpcKind::Guard) dialogueIndex = 0;
                else if (npc.kind == NpcKind::Official) dialogueIndex = 4;
                else if (npc.mood < 45) dialogueIndex = 3;
                const int bubbleW = 220;
                const int bubbleH = 38;
                const int bubbleX = sx + size / 3;
                const int bubbleY = std::max(18, topY - bubbleH - 12);
                fill({bubbleX, bubbleY, bubbleW, bubbleH}, 248, 244, 224, 235);
                fill({bubbleX - 5, bubbleY + bubbleH - 3, 8, 7}, 248, 244, 224, 235);
                dialogue_.render(renderer_, dialogueIndex, bubbleX, bubbleY);
            }
        }

        // 第一人稱準星、皇帝龍袍與雙袖。原遊戲在第一人稱會隱藏頭部，只保留身體、手臂與武器。
        const int bodyBob = jumpTimer_ > 0 ? static_cast<int>(std::sin((0.48f - jumpTimer_) * 13.0f) * 24.0f) : 0;
        auto thickLine = [&](int x1, int y1, int x2, int y2, int thickness, Uint8 r, Uint8 g, Uint8 b) {
            color(r, g, b, 255);
            for (int i = -thickness / 2; i <= thickness / 2; ++i) SDL_RenderDrawLine(renderer_, x1 + i, y1, x2 + i, y2);
        };
        for (int band = 0; band < 120; band += 4) {
            const int y = height - 8 - bodyBob - band;
            const int half = 34 + band / 3;
            fill({width / 2 - half, y, half * 2, 5}, band < 18 ? 143 : 205, band < 18 ? 25 : 151, 42);
        }
        thickLine(width / 2 - 40, height - 115 - bodyBob, width / 2 - 132, height - 24 - bodyBob, 22, 180, 122, 39);
        thickLine(width / 2 + 40, height - 115 - bodyBob, width / 2 + 132, height - 24 - bodyBob, 22, 180, 122, 39);
        fill({width / 2 - 151, height - 35 - bodyBob, 36, 28}, 230, 190, 148);
        fill({width / 2 + 115, height - 35 - bodyBob, 36, 28}, 230, 190, 148);
        fill({width / 2 - 67, height - 102 - bodyBob, 134, 13}, 118, 24, 28);
        color(236, 194, 73, 255);
        SDL_RenderDrawLine(renderer_, width / 2, height - 100 - bodyBob, width / 2, height - 10 - bodyBob);

        // 天子劍，拔劍／揮劍狀態會直接反映在畫面上。
        color(230, 220, 175, 210);
        SDL_RenderDrawLine(renderer_, width / 2 - 8, horizon, width / 2 + 8, horizon);
        SDL_RenderDrawLine(renderer_, width / 2, horizon - 8, width / 2, horizon + 8);
        if (swordDrawn_) {
            const int swing = slashTimer_ > 0 ? static_cast<int>(std::sin(slashTimer_ * 25.0f) * 90.0f) : 0;
            color(238, 220, 155, 230);
            SDL_RenderDrawLine(renderer_, width - 160 + swing, height - 44 - bodyBob, width - 38, height - 205 - bodyBob);
            color(116, 70, 35, 255);
            SDL_RenderDrawLine(renderer_, width - 174 + swing, height - 34 - bodyBob, width - 145 + swing, height - 65 - bodyBob);
        }
        renderCourtHud(width, height);
        fill({24, 24, 260, 34}, 12, 20, 32, 205);
        fill({24, 24, 8, 8}, 246, 205, 78);
        fill({40, 24, std::max(2, stability_ * 230 / 100), 8}, 66, 160, 104);
        fill({24, height - 44, width - 48, 24}, 12, 20, 32, 220);
        color(110, 145, 160, 255);
        SDL_Rect noticeRect{24, height - 44, width - 48, 24};
        SDL_RenderDrawRect(renderer_, &noticeRect);
        const Uint8* keyboard = SDL_GetKeyboardState(nullptr);
        const std::string input = "W" + std::to_string(moveW_ || keyboard[SDL_SCANCODE_W]) + " A" + std::to_string(moveA_ || keyboard[SDL_SCANCODE_A]) + " S" + std::to_string(moveS_ || keyboard[SDL_SCANCODE_S]) + " D" + std::to_string(moveD_ || keyboard[SDL_SCANCODE_D]);
        const auto currentZone = city_.zoneAt({static_cast<int>(std::round(worldX_)), static_cast<int>(std::round(worldY_))});
        SDL_SetWindowTitle(window_, ("御臨天下 | " + std::string(city_.zoneName(currentZone)) + " | 第一人稱皇城 | 位置 " + std::to_string(worldX_).substr(0, 5) + "," + std::to_string(worldY_).substr(0, 5) + " | 輸入 " + input + " | " + simulation_.summary() + " | 禁軍 " + std::to_string(crowd_.livingGuards()) + " | 流寇 " + std::to_string(crowd_.livingHostiles()) + " | " + notice_).c_str());
        SDL_RenderPresent(renderer_);
    }
};

} // namespace yulin

int main() {
    yulin::NativeGame game;
    game.run();
    return 0;
}
