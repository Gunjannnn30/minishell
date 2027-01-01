#include "minishell/jobs.hpp"

#include <sys/wait.h>

#include <algorithm>
#include <cerrno>
#include <sstream>

namespace minishell {

pid_t waitpid_retry(pid_t pid, int* status, int options) {
    pid_t rc = -1;
    do {
        rc = ::waitpid(pid, status, options);
    } while (rc == -1 && errno == EINTR);
    return rc;
}

int decode_wait_status(int status) {
    if (WIFEXITED(status)) {
        return WEXITSTATUS(status);
    }
    if (WIFSIGNALED(status)) {
        return 128 + WTERMSIG(status);
    }
    if (WIFSTOPPED(status)) {
        return 128 + WSTOPSIG(status);
    }
    return 1;
}

int JobTable::add_job(pid_t pgid, std::vector<pid_t> pids, std::string command, JobState state) {
    const int id = next_id_++;
    jobs_.push_back(Job{id, pgid, std::move(pids), std::move(command), state, 0, false});
    return id;
}

Job* JobTable::find_by_id(int id) {
    for (auto& job : jobs_) {
        if (job.id == id) {
            return &job;
        }
    }
    return nullptr;
}

Job* JobTable::find_most_recent() {
    for (auto it = jobs_.rbegin(); it != jobs_.rend(); ++it) {
        if (it->state != JobState::Done) {
            return &(*it);
        }
    }
    return nullptr;
}

std::string JobTable::state_name(JobState state) {
    switch (state) {
    case JobState::Running:
        return "Running";
    case JobState::Stopped:
        return "Stopped";
    case JobState::Done:
        return "Done";
    }
    return "Unknown";
}

void JobTable::mark_job_state(int id, JobState state, int last_status) {
    if (Job* job = find_by_id(id)) {
        job->state = state;
        job->last_status = last_status;
    }
}

std::vector<std::string> JobTable::reap_background() {
    std::vector<std::string> notifications;

    for (auto& job : jobs_) {
        if (job.state == JobState::Done) {
            continue;
        }

        bool any_alive = false;
        bool any_stopped = false;
        for (pid_t& pid : job.pids) {
            if (pid <= 0) {
                continue;
            }
            int status = 0;
            const pid_t rc = waitpid_retry(pid, &status, WNOHANG | WUNTRACED | WCONTINUED);
            if (rc == 0) {
                any_alive = true;
            } else if (rc == pid) {
                if (WIFSTOPPED(status)) {
                    any_stopped = true;
                    any_alive = true;
                    job.last_status = decode_wait_status(status);
                } else if (WIFCONTINUED(status)) {
                    job.state = JobState::Running;
                    any_alive = true;
                } else {
                    job.last_status = decode_wait_status(status);
                    pid = -1;
                }
            } else if (rc == -1 && errno == ECHILD) {
                pid = -1;
            } else {
                any_alive = true;
            }
        }

        if (!any_alive) {
            job.state = JobState::Done;
            if (!job.notified_done) {
                std::ostringstream oss;
                oss << "[" << job.id << "]  Done\t\t" << job.command;
                notifications.push_back(oss.str());
                job.notified_done = true;
            }
        } else if (any_stopped && job.state != JobState::Stopped) {
            job.state = JobState::Stopped;
            std::ostringstream oss;
            oss << "[" << job.id << "]  Stopped\t\t" << job.command;
            notifications.push_back(oss.str());
        }
    }

    prune_done();
    return notifications;
}

void JobTable::prune_done() {
    jobs_.erase(std::remove_if(jobs_.begin(), jobs_.end(),
                               [](const Job& j) { return j.state == JobState::Done && j.notified_done; }),
                jobs_.end());
}

} // namespace minishell
