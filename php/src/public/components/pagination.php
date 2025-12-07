<?php
if (!function_exists('render_pagination')) {
    function render_pagination(int $page, int $total_pages, string $base_url, array $opts = [])
    {
        $page = max(1, min($page, max(1, $total_pages)));
        $total_pages = max(1, $total_pages);

        $per_page = $opts['per_page'] ?? 4; # defaultnya 4 items per page
        $per_choice = $opts['choices'] ?? [4, 8, 12, 16];

        $build_url = function ($new_page, $limit = null) use ($base_url) {
            $params = $_GET;
            $params['page'] = $new_page;
            if ($limit !== null)
                $params['limit'] = $limit;
            return htmlspecialchars($base_url . '?' . http_build_query($params));
        };

        echo '<div class="pg-wrap">';

        $prev = max(1, $page - 1);
        $prev_class = $page == 1 ? ' disabled' : '';
        echo '<a class="pg-btn pg-prev' . $prev_class . '" href="' . $build_url($prev) . '">
                <img src="/assets/dropdown.svg" alt="prev">
            </a>';

        if ($total_pages <= 5) {
            for ($i = 1; $i <= $total_pages; $i++) {
                $active_class = $i == $page ? ' active' : '';
                echo '<a class="pg-btn' . $active_class . '" href="' . $build_url($i) . '">' . $i . '</a>';
            }
        } else {
            echo '<a class="pg-btn' . ($page == 1 ? ' active' : '') . '" href="' . $build_url(1) . '">1</a>';

            if ($page > 3)
                echo '<span class="pg-dots">...</span>';

            if ($page <= 2) {
                $start = 2;
                $end = 3;
            } elseif ($page >= $total_pages - 1) {
                $start = $total_pages - 2;
                $end = $total_pages - 1;
            } else {
                $start = $page - 1;
                $end = $page + 1;
            }

            for ($i = $start; $i <= $end; $i++) {
                if ($i > 1 && $i < $total_pages) {
                    $active_class = $i == $page ? ' active' : '';
                    echo '<a class="pg-btn' . $active_class . '" href="' . $build_url($i) . '">' . $i . '</a>';
                }
            }

            if ($page < $total_pages - 2)
                echo '<span class="pg-dots">...</span>';

            echo '<a class="pg-btn' . ($page == $total_pages ? ' active' : '') . '" href="' . $build_url($total_pages) . '">' . $total_pages . '</a>';
        }

        $next = min($total_pages, $page + 1);
        $next_class = $page == $total_pages ? ' disabled' : '';
        echo '<a class="pg-btn pg-next' . $next_class . '" href="' . $build_url($next) . '">
                <img src="/assets/dropdown.svg" alt="next">
            </a>';

        echo '<div class="pg-select-wrap">';
        echo '<select class="pg-select" onchange="location=\'' . $build_url(1, '') . '\'+this.value;">';
        foreach ($per_choice as $opt) {
            $selected = ($opt == $per_page) ? ' selected' : '';
            echo '<option value="' . $opt . '"' . $selected . '>' . $opt . '</option>';
        }
        echo '</select>';
        echo '</div>';

        echo '</div>';
    }
}
?>