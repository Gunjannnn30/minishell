#pragma once

#include <sys/types.h>

#include <optional>
#include <string>
#include <vector>

namespace minishell {

enum class JobState {
    Running,
    Stopped,
    Done,
};

struct Job {
    int id = 0;
    pid_t pgid = -1;
    std::vector<pid_t> pids;
    std::string command;
    JobState state = JobState::Running;
    int last_status = 0;
    bool notified_done = false;
};

class JobTable {
public:
    JobTable() = default;

    int add_job(pid_t pgid, std::vector<pid_t> pids, std::string command, JobState state);

    [[nodiscard]] std::vector<Job>& jobs() noexcept { return jobs_; }
    [[nodiscard]] const std::vector<Job>& jobs() const noexcept { return jobs_; }

    [[nodiscard]] Job* find_by_id(int id);
    [[nodiscard]] Job* find_most_recent();

    // Reap any finished or stopped background children without blocking.
    // Returns notification lines for jobs that transitioned to Done/Stopped.
    std::vector<std::string> reap_background();

    // Remove jobs already marked done and notified.
    void prune_done();

    void mark_job_state(int id, JobState state, int last_status = 0);

    [[nodiscard]] static std::string state_name(JobState state);

private:
    int next_id_ = 1;
    std::vector<Job> jobs_;
};

// Safe waitpid wrapper that retries on EINTR.
pid_t waitpid_retry(pid_t pid, int* status, int options);

// Convert POSIX wait status to shell exit code (0-255, or 128+sig for signals).
int decode_wait_status(int status);

} // namespace minishell
