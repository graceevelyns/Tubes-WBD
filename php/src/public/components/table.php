<?php
if (!function_exists('tb_esc')) {
    function tb_esc($v)
    {
        return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8');
    }
}

if (!function_exists('render_table')) {
    function render_table(array $columns, array $rows, array $opts = [])
    {
        $raw = $opts['raw_keys'] ?? [];
        $tclass = 'tb ' . ($opts['table_class'] ?? '');

        echo '<div class="tb-wrap">';
        echo '<table class="' . tb_esc(trim($tclass)) . '" role="table">';
        echo '<thead><tr>';
        foreach ($columns as $c) {
            $label = $c['label'] ?? $c['key'];
            $cls = $c['class'] ?? '';
            echo '<th scope="col" class="' . tb_esc($cls) . '">' . tb_esc($label) . '</th>';
        }
        echo '</tr></thead><tbody>';

        foreach ($rows as $r) {
            echo '<tr>';
            foreach ($columns as $c) {
                $k = $c['key'];
                $cls = $c['class'] ?? '';
                $val = $r[$k] ?? '';
                if (in_array($k, $raw, true)) {
                    echo '<td class="' . tb_esc($cls) . '">' . $val . '</td>';      // raw HTML
                } else {
                    echo '<td class="' . tb_esc($cls) . '">' . tb_esc($val) . '</td>';
                }
            }
            echo '</tr>';
        }

        echo '</tbody></table></div>';
    }
}

if (!function_exists('tb_badge')) {
    function tb_badge(string $text, string $variant = 'success')
    {
        $variants = ['success', 'warn', 'danger', 'neutral'];
        $v = in_array($variant, $variants, true) ? $variant : 'neutral';
        return '<span class="badge badge-' . $v . '">' . tb_esc($text) . '</span>';
    }
}
if (!function_exists('tb_btn')) {
    function tb_btn(string $label, string $variant = 'outline-success', string $href = '#')
    {
        $allowed = ['outline-success', 'outline-danger', 'gray'];
        $v = in_array($variant, $allowed, true) ? $variant : 'gray';
        return '<a href="' . tb_esc($href) . '" class="btn btn-' . $v . '">' . tb_esc($label) . '</a>';
    }
}
