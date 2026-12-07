cmake_minimum_required(VERSION 3.20)
project(YuLinTianXia LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_executable(yulin_native WIN32
    main.cpp native_gameplay.cpp native_rules.cpp native_city.cpp native_crowd.cpp
    native_dialogue.cpp native_emperor.cpp native_camera.cpp native_ui.cpp native_renderer.cpp native_services.cpp native_sky.cpp native_ground.cpp native_houses.cpp native_model.cpp native_pbr.cpp)
target_compile_definitions(yulin_native PRIVATE SDL_MAIN_HANDLED)
target_compile_options(yulin_native PRIVATE $<$<CXX_COMPILER_ID:GNU,Clang>:-Wall;-Wextra;-pedantic>)

find_package(SDL2 CONFIG QUIET)
find_package(OpenGL QUIET)
if(TARGET SDL2::SDL2)
    target_link_libraries(yulin_native PRIVATE SDL2::SDL2)
elseif(DEFINED SDL2_ROOT)
    find_path(SDL2_INCLUDE_DIR SDL.h PATHS "${SDL2_ROOT}/include" "${SDL2_ROOT}/include/SDL2" NO_DEFAULT_PATH)
    find_library(SDL2_LIBRARY NAMES SDL2 libSDL2 PATHS
        "${SDL2_ROOT}/lib/x64" "${SDL2_ROOT}/lib/x86" "${SDL2_ROOT}/lib"
        NO_DEFAULT_PATH)
    if(NOT SDL2_INCLUDE_DIR OR NOT SDL2_LIBRARY)
        message(FATAL_ERROR "SDL2_ROOT is set but SDL2 headers/library were not found. Expected include/SDL.h and lib/x64/SDL2.lib or libSDL2.dll.a.")
    endif()
    target_include_directories(yulin_native PRIVATE "${SDL2_INCLUDE_DIR}")
    target_link_libraries(yulin_native PRIVATE "${SDL2_LIBRARY}")
else()
    message(FATAL_ERROR "SDL2 not found. Install SDL2 with vcpkg or pass -DSDL2_ROOT=C:/path/to/SDL2-devel.")
endif()

if(OpenGL_FOUND)
    target_link_libraries(yulin_native PRIVATE OpenGL::GL)
endif()

if(MSVC)
    target_compile_options(yulin_native PRIVATE /W4 /utf-8)
endif()

set_target_properties(yulin_native PROPERTIES
    OUTPUT_NAME "yulin_native"
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin"
)
