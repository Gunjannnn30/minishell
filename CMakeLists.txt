cmake_minimum_required(VERSION 3.16)
project(MiniShell VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

option(MINISHELL_BUILD_TESTS "Build MiniShell unit and integration tests" ON)
option(MINISHELL_ENABLE_SANITIZERS "Enable AddressSanitizer and UndefinedBehaviorSanitizer" OFF)
option(MINISHELL_WARNINGS_AS_ERRORS "Treat compiler warnings as errors" OFF)

if(WIN32 AND NOT CYGWIN)
    message(FATAL_ERROR
        "MiniShell's native executable requires POSIX system calls (fork, execvp, pipe, dup2, waitpid).\n"
        "On Windows, please build inside WSL (Ubuntu/Debian). See docs/development.md for instructions."
    )
endif()

add_library(minishell_core STATIC
    native/src/lexer.cpp
    native/src/parser.cpp
    native/src/environment.cpp
    native/src/history.cpp
    native/src/jobs.cpp
    native/src/redirection.cpp
    native/src/builtins.cpp
    native/src/pipeline.cpp
    native/src/executor.cpp
    native/src/shell.cpp
)

target_include_directories(minishell_core
    PUBLIC
        ${CMAKE_CURRENT_SOURCE_DIR}/native/include
)

target_compile_options(minishell_core
    PUBLIC
        -Wall
        -Wextra
        -Wpedantic
        -Wshadow
        -Wconversion
        -Wsign-conversion
)

if(MINISHELL_WARNINGS_AS_ERRORS)
    target_compile_options(minishell_core PUBLIC -Werror)
endif()

if(MINISHELL_ENABLE_SANITIZERS)
    target_compile_options(minishell_core PUBLIC -fsanitize=address,undefined -fno-omit-frame-pointer -g)
    target_link_options(minishell_core PUBLIC -fsanitize=address,undefined)
endif()

add_executable(minishell native/src/main.cpp)
target_link_libraries(minishell PRIVATE minishell_core)

install(TARGETS minishell RUNTIME DESTINATION bin)

if(MINISHELL_BUILD_TESTS)
    include(CTest)
    enable_testing()

    find_package(GTest QUIET)
    if(NOT GTest_FOUND)
        include(FetchContent)
        FetchContent_Declare(
            googletest
            URL https://github.com/google/googletest/archive/refs/tags/v1.15.2.tar.gz
            DOWNLOAD_EXTRACT_TIMESTAMP TRUE
        )
        set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
        FetchContent_MakeAvailable(googletest)
    endif()

    add_executable(minishell_tests
        native/tests/test_lexer.cpp
        native/tests/test_parser.cpp
        native/tests/test_environment.cpp
        native/tests/test_history.cpp
        native/tests/test_builtins.cpp
        native/tests/test_redirection.cpp
        native/tests/test_pipeline.cpp
        native/tests/test_shared_fixtures.cpp
        native/tests/test_integration.cpp
    )

    target_link_libraries(minishell_tests
        PRIVATE
            minishell_core
            GTest::gtest_main
    )

    target_compile_definitions(minishell_tests
        PRIVATE
            MINISHELL_BINARY_PATH="$<TARGET_FILE:minishell>"
            MINISHELL_FIXTURES_DIR="${CMAKE_CURRENT_SOURCE_DIR}/fixtures"
    )

    include(GoogleTest)
    gtest_discover_tests(minishell_tests)
endif()
