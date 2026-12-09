<?php
require __DIR__ . '/verify-language.php';
function esc_url($v) { return htmlspecialchars($v, ENT_QUOTES); }
function esc_attr($v) { return htmlspecialchars($v, ENT_QUOTES); }
function esc_html($v) { return htmlspecialchars($v, ENT_QUOTES); }
function get_theme_file_uri($v) { return 'https://example.test/' . $v; }
$GLOBALS['admin'] = false;
foreach (['en' => 'gb', 'de' => 'de'] as $language => $flag) {
    $_GET = ['dg_lang' => $language];
    ob_start();
    require DG_DIR . '/template-parts/global/language-switcher.php';
    $html = ob_get_clean();
    preg_match('/<summary[\s\S]*?<\/summary>/', $html, $matches);
    if (!str_contains($matches[0], '/flags/' . $flag . '.svg') || !str_contains($matches[0], '>' . strtoupper($language) . '</span>')) {
        throw new RuntimeException('Wrong current language: ' . $language);
    }
    echo 'PASS: current language flag and label: ' . $language . PHP_EOL;
    file_put_contents(__DIR__ . '/language-menu-preview.html', $html);
}
