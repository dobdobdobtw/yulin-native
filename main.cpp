#include <SDL2/SDL.h>
#include "native_city.hpp"
#include "native_crowd.hpp"
#include "native_gameplay.hpp"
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
static int manhattan(Vec2 a, Vec2 b) { return std::abs(a.x - b.x) + std::abs(a.y - b.y); }

struct Npc {
    std::string name;
    std::string title;
    char glyph{'C'};
    Vec2 pos;
    Vec2 home;
    int hp{100};
    int mood{60};
    bool guard{false};
    bool rebel{false};
    bool alive{true};
    int thinkTimer{0};
};

class NativeGame {
public:
    static constexpr int W = 31;
    static constexpr int H = 15;
    static constexpr int Cell = 28;

    NativeGame() : rng_(1337) {
        simulation_.reset(20261203);
        npcs_ = {
            {"玄武", "禁軍校尉", 'G', {6, 4}, {6, 4}, 100, 72, true},
            {"青雲", "禁軍巡尉", 'G', {24, 10}, {24, 10}, 100, 65, true},
            {"沈相", "首輔大臣", 'O', {15, 4}, {15, 4}, 100, 55},
            {"蘇掌櫃", "東市商人", 'C', {24, 4}, {24, 4}, 100, 67},
            {"林阿福", "城中百姓", 'C', {7, 10}, {7, 10}, 100, 50},
            {"韓太醫", "太醫令", 'O', {19, 10}, {19, 10}, 100, 78},
            {"趙小乙", "城門守卒", 'G', {2, 7}, {2, 7}, 100, 58, true},
            {"黑風", "流寇頭目", 'R', {28, 7}, {28, 7}, 100, 30, false, true},
        };
    }

    ~NativeGame() { shutdown(); }

    bool init() {
        if (SDL_Init(SDL_INIT_VIDEO | SDL_INIT_TIMER) != 0) {
            std::cerr << "SDL_Init failed: " << SDL_GetError() << '\n';
            return false;
        }
        SDL_SetHint(SDL_HINT_RENDER_SCALE_QUALITY, "1");
        window_ = SDL_CreateWindow(
            "御臨天下 | C++ SDL2 Native Engine",
            SDL_WINDOWPOS_CENTERED, SDL_WINDOWPOS_CENTERED, 1280, 720,
            SDL_WINDOW_SHOWN | SDL_WINDOW_RESIZABLE);
        if (!window_) {
            std::cerr << "SDL_CreateWindow failed: " << SDL_GetError() << '\n';
            return false;
        }
        renderer_ = SDL_CreateRenderer(window_, -1, SDL_RENDERER_ACCELERATED | SDL_RENDERER_PRESENTVSYNC);
        if (!renderer_) renderer_ = SDL_CreateRenderer(window_, -1, SDL_RENDERER_SOFTWARE);
        if (!renderer_) {
            std::cerr << "SDL_CreateRenderer failed: " << SDL_GetError() << '\n';
            return false;
        }
        SDL_SetRenderDrawBlendMode(renderer_, SDL_BLENDMODE_BLEND);
        // 先讓視窗取得正常鍵盤焦點；點擊視窗後才捕捉滑鼠，避免 Windows 啟動時鍵盤輸入被搶走。
        SDL_SetRelativeMouseMode(SDL_FALSE);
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
                    pitch_ = std::clamp(pitch_ + static_cast<float>(event.motion.yrel) * 0.0028f, -0.72f, 0.72f);
                }
                if (event.type == SDL_MOUSEBUTTONDOWN && event.button.button == SDL_BUTTON_LEFT) {
                    if (!SDL_GetRelativeMouseMode()) SDL_SetRelativeMouseMode(SDL_TRUE);
                    else swingSword();
                }
                if (event.type == SDL_WINDOWEVENT && event.window.event == SDL_WINDOWEVENT_FOCUS_LOST) {
                    keys_.fill(false);
                    moveW_ = moveA_ = moveS_ = moveD_ = false;
                }
            }
            const auto now = SDL_GetTicks64();
            const float dt = std::min(0.1f, static_cast<float>(now - last) / 1000.0f);
            last = now;
            moveContinuous(dt);
            if (jumpTimer_ > 0) jumpTimer_ = std::max(0.0f, jumpTimer_ - dt);
            if (slashTimer_ > 0) slashTimer_ = std::max(0.0f, slashTimer_ - dt);
            if (now - simulationClock >= 220) {
                simulate();
                simulationClock = now;
            }
            render(dt);
            SDL_Delay(1);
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
    std::vector<Npc> npcs_;
    std::mt19937 rng_;
    NativeCity city_;
    NativeCrowd crowd_;
    ImperialSimulation simulation_;

    void shutdown() {
        if (renderer_) SDL_DestroyRenderer(renderer_);
        if (window_) SDL_DestroyWindow(window_);
        renderer_ = nullptr;
        window_ = nullptr;
        SDL_Quit();
    }

    bool inside(Vec2 p) const { return city_.isInside({p.x, p.y}); }
    bool building(Vec2 p) const { return city_.isBlocked({p.x, p.y}); }
    Npc* nearestNpc(int maxDistance = 6) {
        Npc* best = nullptr; int bestDistance = maxDistance + 1;
        for (auto& npc : npcs_) if (npc.alive) {
            const int distance = manhattan(emperor_, npc.pos);
            if (distance < bestDistance) { bestDistance = distance; best = &npc; }
        }
        return best;
    }

    void handleKey(SDL_Keycode key, bool& running) {
        if (key == SDLK_q) { running = false; return; }
        if (key == SDLK_ESCAPE) {
            SDL_SetRelativeMouseMode(SDL_GetRelativeMouseMode() ? SDL_FALSE : SDL_TRUE);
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
        const float nextX = std::clamp(worldX_ + dx, 1.1f, static_cast<float>(W - 2) - 0.1f);
        const float nextY = std::clamp(worldY_ + dy, 1.1f, static_cast<float>(H - 2) - 0.1f);
        Vec2 cell{static_cast<int>(std::round(nextX)), static_cast<int>(std::round(nextY))};
        if (!building(cell)) { worldX_ = nextX; worldY_ = nextY; emperor_ = cell; notice_ = "陛下正在巡視皇城。"; }
    }

    void move(Vec2 delta) {
        Vec2 next{emperor_.x + delta.x, emperor_.y + delta.y};
        if (!inside(next) || building(next)) { notice_ = "前方有城牆或建築，皇帝無法通行。"; return; }
        emperor_ = next;
        notice_ = "陛下正在巡視皇城。";
    }

    void talk() {
        Npc* npc = nearestNpc(3);
        if (!npc) { notice_ = "附近沒有可交談的人。"; return; }
        npc->mood = std::min(100, npc->mood + 8);
        notice_ = npc->name + npc->title + "跪拜：陛下萬安！";
    }

    void order() {
        Npc* npc = nearestNpc();
        if (!npc) { notice_ = "附近沒有能接旨的臣民。"; return; }
        npc->mood = std::min(100, npc->mood + 4);
        if (npc->guard) {
            npc->pos = {std::clamp(emperor_.x + 2, 1, W - 2), emperor_.y};
            notice_ = "奉旨！" + npc->name + "率禁軍前往指定位置巡防。";
        } else {
            npc->pos = npc->home;
            notice_ = npc->name + "領旨，返回職守處理政務。";
        }
    }

    void raid() {
        auto rebelIt = std::find_if(npcs_.begin(), npcs_.end(), [](const Npc& n) { return n.rebel && n.alive; });
        auto guardIt = std::find_if(npcs_.begin(), npcs_.end(), [](const Npc& n) { return n.guard && n.alive; });
        if (rebelIt == npcs_.end()) { notice_ = "城內已無流寇，京城安定。"; return; }
        if (guardIt == npcs_.end()) { notice_ = "沒有可調動的禁軍。"; return; }
        rebelIt->hp -= 45; guardIt->hp -= 12;
        if (rebelIt->hp <= 0) {
            rebelIt->alive = false; stability_ = std::min(100, stability_ + 8);
            notice_ = "禁軍擒獲流寇頭目，京城安定提升！";
        } else notice_ = "交鋒激烈，流寇仍在負隅頑抗。";
    }

    void interact() {
        Npc* npc = nearestNpc(3);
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
        crowd_.tick(0.22f, {static_cast<int>(std::round(worldX_)), static_cast<int>(std::round(worldY_))}, city_);
        ++turn_; if (turn_ % 80 == 0) ++day_;
        for (auto& npc : npcs_) {
            if (!npc.alive || npc.rebel || npc.thinkTimer-- > 0) continue;
            npc.thinkTimer = 4 + static_cast<int>(rng_() % 8);
            if (manhattan(npc.pos, npc.home) > 0) {
                if (npc.pos.x < npc.home.x) ++npc.pos.x; else if (npc.pos.x > npc.home.x) --npc.pos.x;
                if (npc.pos.y < npc.home.y) ++npc.pos.y; else if (npc.pos.y > npc.home.y) --npc.pos.y;
            } else if ((rng_() % 5) == 0) {
                Vec2 next{npc.pos.x + static_cast<int>(rng_() % 3) - 1, npc.pos.y + static_cast<int>(rng_() % 3) - 1};
                if (inside(next) && !building(next)) npc.pos = next;
            }
        }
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

    void render(float /*dt*/) {
        int width = 1280, height = 720;
        SDL_GetWindowSize(window_, &width, &height);
        const float fov = 1.12f;
        const int horizon = height / 2 - static_cast<int>(pitch_ * height * 0.34f);
        color(13, 22, 39); SDL_RenderClear(renderer_);
        fill({0, 0, width, horizon}, 20, 34, 60);
        fill({0, horizon, width, height}, 36, 45, 40);

        // 軟體 ray-casting：每條垂直光線都依城牆距離縮放，形成可旋轉的第一人稱城池。
        for (int x = 0; x < width; x += 2) {
            const float camera = (static_cast<float>(x) / width - 0.5f) * fov;
            const float angle = yaw_ + camera;
            const float rayX = std::sin(angle), rayY = -std::cos(angle);
            float distance = 0.08f;
            Vec2 hit{0, 0};
            for (; distance < 40.0f; distance += 0.035f) {
                const float rx = worldX_ + rayX * distance;
                const float ry = worldY_ + rayY * distance;
                hit = {static_cast<int>(std::floor(rx)), static_cast<int>(std::floor(ry))};
                if (!inside(hit) || building(hit)) break;
            }
            const float corrected = std::max(0.08f, distance * std::cos(camera));
            const int wallHeight = std::min(height, static_cast<int>(height * 0.92f / corrected));
            const int top = horizon - wallHeight / 2;
            const Uint8 shade = static_cast<Uint8>(std::clamp(155.0f - corrected * 5.0f, 42.0f, 150.0f));
            color(shade, static_cast<Uint8>(shade * 0.67f), static_cast<Uint8>(shade * 0.42f));
            SDL_RenderDrawLine(renderer_, x, top, x, horizon + wallHeight / 2);
            if ((x / 2) % 12 == 0) {
                color(static_cast<Uint8>(std::min(220, shade + 38)), static_cast<Uint8>(shade * 0.8f), static_cast<Uint8>(shade * 0.55f));
                SDL_RenderDrawPoint(renderer_, x, top + 2);
            }
        }

        // 以 billboard 方式呈現城中 NPC，保留禁軍、官員、百姓與流寇的視覺辨識。
        for (const auto& npc : npcs_) if (npc.alive) {
            const float dx = static_cast<float>(npc.pos.x) - worldX_;
            const float dy = static_cast<float>(npc.pos.y) - worldY_;
            const float distance = std::sqrt(dx * dx + dy * dy);
            float relative = std::atan2(dx, -dy) - yaw_;
            while (relative > 3.1415926f) relative -= 6.2831852f;
            while (relative < -3.1415926f) relative += 6.2831852f;
            if (distance < 0.35f || std::abs(relative) > fov * 0.58f) continue;
            const int sx = width / 2 + static_cast<int>(std::tan(relative) / std::tan(fov / 2.0f) * width / 2.0f);
            const int size = std::clamp(static_cast<int>(250.0f / distance), 8, 150);
            if (sx < -size || sx > width + size) continue;
            const Uint8 rr = npc.rebel ? 215 : npc.guard ? 70 : npc.glyph == 'O' ? 185 : 85;
            const Uint8 gg = npc.rebel ? 55 : npc.guard ? 145 : npc.glyph == 'O' ? 125 : 155;
            fill({sx - size / 4, horizon - size, size / 2, size}, rr, gg, 70, 235);
            fill({sx - size / 4, horizon - size - 7, size / 2, 4}, 25, 25, 25);
            fill({sx - size / 4, horizon - size - 7, std::max(1, size * npc.hp / 200), 4}, 210, 65, 55);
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
        SDL_SetWindowTitle(window_, ("御臨天下 | 第一人稱皇城 | 位置 " + std::to_string(worldX_).substr(0, 5) + "," + std::to_string(worldY_).substr(0, 5) + " | 輸入 " + input + " | " + simulation_.summary() + " | 禁軍 " + std::to_string(crowd_.livingGuards()) + " | 流寇 " + std::to_string(crowd_.livingHostiles()) + " | " + notice_).c_str());
        SDL_RenderPresent(renderer_);
    }
};

} // namespace yulin

int main() {
    yulin::NativeGame game;
    game.run();
    return 0;
}
