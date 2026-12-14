$(function () {
    var container = $('#container');
    var bird = $('#bird');
    var pole = $('.pole');
    var pole_1 = $('#pole_1');
    var pole_2 = $('#pole_2');
    var fire_top = $('#fire_jet_top');
    var fire_bottom = $('#fire_jet_bottom');
    var score = $('#score');
    var level_display = $('#level');
    var best_display = $('#best_score');
    var play_btn = $('#play_btn');
    var restart_btn = $('#restart_btn');

    var container_width = parseInt(container.width());
    var container_height = parseInt(container.height());
    var pole_initial_position = parseInt(pole.css('right'));
    var pole_initial_height = parseInt(pole.css('height'));
    var bird_left = parseInt(bird.css('left'));
    var bird_height = parseInt(bird.height());
    var speed = 10;

    // Lưu kỷ lục cao nhất vào localStorage
    var high_score = parseInt(localStorage.getItem('flappy_high_score')) || 0;
    best_display.text('Best: ' + high_score);

    var go_up = false;
    var score_updated = false;
    var game_over = false;
    var game_started = false;
    var current_level = 1;
    var current_interval = 40; // Level 1: Interval = 40
    var the_game = null;

    // Biến bật/tắt chế độ tự động chơi (Auto-Play) bằng phím X
    var is_auto_play = false;

    // Trạng thái phun lửa ngẫu nhiên cho cả ống trên và ống dưới
    var fire_timer = 0;
    var topFire = { active: false, hasFire: false, warnStart: 0, fireStart: 0, end: 0 };
    var bottomFire = { active: false, hasFire: false, warnStart: 0, fireStart: 0, end: 0 };

    function createRandomFireConfig(chance) {
        var hasFire = Math.random() < chance;
        var warnStart = Math.floor(Math.random() * 6) + 2;
        var fireStart = warnStart + 6;
        var end = fireStart + Math.floor(Math.random() * 14) + 18;
        return { active: false, hasFire: hasFire, warnStart: warnStart, fireStart: fireStart, end: end };
    }

    function randomizeBothFires() {
        fire_timer = 0;
        pole_1.removeClass('warning');
        pole_2.removeClass('warning');
        fire_top.removeClass('active');
        fire_bottom.removeClass('active');

        topFire = createRandomFireConfig(0.5);
        bottomFire = createRandomFireConfig(0.55);

        if (topFire.hasFire && bottomFire.hasFire) {
            bottomFire.warnStart += 12;
            bottomFire.fireStart += 12;
            bottomFire.end += 12;
        }
    }

    randomizeBothFires();

    // Cập nhật chữ hiển thị Level + trạng thái AUTO
    function updateLevelLabel() {
        var autoText = is_auto_play ? ' | AUTO: ON' : '';
        level_display.text('Level: ' + current_level + autoText);
    }

    // Kiểm tra mốc điểm đổi Level & tốc độ Interval
    function checkLevelAndSpeed(currentScore) {
        var new_level = 1;
        var new_interval = 40;

        if (currentScore >= 50) {
            win_the_game();
            return;
        } else if (currentScore >= 40) {
            new_level = 4;
            new_interval = 20;
        } else if (currentScore >= 20) {
            new_level = 3;
            new_interval = 25;
        } else if (currentScore >= 5) {
            new_level = 2;
            new_interval = 30;
        }

        if (new_level !== current_level) {
            current_level = new_level;
            current_interval = new_interval;
            updateLevelLabel();

            container.removeClass('level-2 level-3 level-4').addClass('level-' + current_level);

            clearInterval(the_game);
            the_game = setInterval(game_loop, current_interval);
        }
    }

    // ==================== AI TỰ ĐỘNG ĐIỀU KHIỂN MÁY BAY (AUTO-PLAY) ====================
    function runAutoPilot() {
        var topLimit = pole_1.outerHeight();
        var bottomLimit = container_height - pole_2.outerHeight();

        // Nếu ống trên sắp hoặc đang phun lửa -> né thấp xuống
        if (topFire.active || pole_1.hasClass('warning')) {
            topLimit += fire_top.outerHeight() || 70;
        }
        // Nếu ống dưới sắp hoặc đang phun lửa -> bay cao lên
        if (bottomFire.active || pole_2.hasClass('warning')) {
            bottomLimit -= fire_bottom.outerHeight() || 70;
        }

        // Tính tọa độ tâm an toàn giữa khe hở
        var safeCenterY = (topLimit + bottomLimit) / 2;
        var birdCenterY = parseInt(bird.css('top')) + (bird_height / 2);

        // Nếu máy bay thấp hơn tâm an toàn thì bay lên, ngược lại thả rơi tự do
        if (birdCenterY > safeCenterY + 4) {
            up();
        } else {
            go_down();
        }
    }

    // Vòng lặp chính của game
    function game_loop() {
        if (
            collision(bird, pole_1) ||
            collision(bird, pole_2) ||
            (topFire.active && collision(bird, fire_top)) ||
            (bottomFire.active && collision(bird, fire_bottom)) ||
            parseInt(bird.css('top')) <= 0 ||
            parseInt(bird.css('top')) > container_height - bird_height
        ) {
            stop_the_game();
        } else {
            var pole_current_position = parseInt(pole.css('right'));

            // Cộng điểm khi vượt qua ống
            if (pole_current_position > container_width - bird_left) {
                if (score_updated === false) {
                    var updated_score = parseInt(score.text()) + 1;
                    score.text(updated_score);
                    score_updated = true;

                    if (updated_score > high_score) {
                        high_score = updated_score;
                        localStorage.setItem('flappy_high_score', high_score);
                        best_display.text('Best: ' + high_score + ' ★');
                    }

                    checkLevelAndSpeed(updated_score);
                    if (game_over) return;
                }
            }

            // Tạo cặp ống mới & random lại lửa cho cả ống trên và ống dưới
            if (pole_current_position > container_width) {
                var new_height = parseInt(Math.random() * 110) - 55;
                var pole1_h = pole_initial_height + new_height;
                var pole2_h = pole_initial_height - new_height;

                pole_1.css('height', pole1_h);
                pole_2.css('height', pole2_h);

                randomizeBothFires();

                score_updated = false;
                pole_current_position = pole_initial_position;
            }

            // Di chuyển ống và 2 cột lửa đồng bộ sang trái + luôn dính khít miệng ống
            var next_pos = pole_current_position + speed;
            pole.css('right', next_pos);
            $('.fire_jet').css('right', (next_pos + 8) + 'px');
            fire_top.css('top', (pole_1.outerHeight() - 2) + 'px');
            fire_bottom.css('bottom', (pole_2.outerHeight() - 2) + 'px');

            // Cập nhật lửa ống trên & ống dưới
            fire_timer++;

            if (topFire.hasFire) {
                if (fire_timer >= topFire.end) {
                    topFire.active = false;
                    pole_1.removeClass('warning');
                    fire_top.removeClass('active');
                } else if (fire_timer >= topFire.fireStart) {
                    topFire.active = true;
                    pole_1.removeClass('warning');
                    fire_top.addClass('active');
                } else if (fire_timer >= topFire.warnStart) {
                    topFire.active = false;
                    pole_1.addClass('warning');
                    fire_top.removeClass('active');
                }
            }

            if (bottomFire.hasFire) {
                if (fire_timer >= bottomFire.end) {
                    bottomFire.active = false;
                    pole_2.removeClass('warning');
                    fire_bottom.removeClass('active');
                } else if (fire_timer >= bottomFire.fireStart) {
                    bottomFire.active = true;
                    pole_2.removeClass('warning');
                    fire_bottom.addClass('active');
                } else if (fire_timer >= bottomFire.warnStart) {
                    bottomFire.active = false;
                    pole_2.addClass('warning');
                    fire_bottom.removeClass('active');
                }
            }

            // Điều khiển máy bay: Auto-Play (nếu bật phím X) hoặc người chơi tự lái
            if (is_auto_play) {
                runAutoPilot();
            } else if (go_up === false) {
                go_down();
            }
        }
    }

    // Bắt đầu chơi
    play_btn.click(function () {
        play_btn.hide();
        game_started = true;
        $(this).blur();
        the_game = setInterval(game_loop, current_interval);
    });

    // Tự động bay thẳng vào chơi luôn nếu vừa bấm Space để chơi lại
    if (sessionStorage.getItem('auto_play') === 'true') {
        sessionStorage.removeItem('auto_play');
        play_btn.click();
    }

    // Phím Mũi tên xuống (bay lên), phím X (bật/tắt tự động chơi), phím Space (chơi lại ngay)
    $(document).on('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.keyCode === 40) {
            e.preventDefault();
            if (game_started && !game_over && !is_auto_play && go_up === false) {
                go_up = setInterval(up, 35);
            }
        } else if (e.key === 'x' || e.key === 'X' || e.keyCode === 88) {
            if (game_started && !game_over) {
                is_auto_play = !is_auto_play; // Bật/tắt chế độ tự động chơi
                clearInterval(go_up);
                go_up = false;
                updateLevelLabel();
            }
        } else if ((e.code === 'Space' || e.keyCode === 32) && game_over) {
            e.preventDefault();
            sessionStorage.setItem('auto_play', 'true');
            location.reload();
        }
    });

    // Nhả phím mũi tên xuống
    $(document).on('keyup', function (e) {
        if (e.key === 'ArrowDown' || e.keyCode === 40) {
            clearInterval(go_up);
            go_up = false;
        }
    });

    function go_down() {
        bird.css({
            'top': parseInt(bird.css('top')) + 5,
            'transform': 'scaleX(-1) rotate(-22deg)'
        });
    }

    function up() {
        bird.css({
            'top': parseInt(bird.css('top')) - 9,
            'transform': 'scaleX(-1) rotate(25deg)'
        });
    }

    function stop_the_game() {
        clearInterval(the_game);
        clearInterval(go_up);
        game_over = true;
        restart_btn.html('Chơi lại (Nhấn phím Space)').css('display', 'block');
    }

    function win_the_game() {
        clearInterval(the_game);
        clearInterval(go_up);
        game_over = true;
        play_btn.html('CHIẾN THẮNG!<br><small style="font-size: 16px;">Bạn đã vượt qua cột phun lửa & đạt 50 điểm!</small>').show();
        restart_btn.html('Chơi lại (Nhấn phím Space)').css('display', 'block');
    }

    restart_btn.click(function () {
        sessionStorage.setItem('auto_play', 'true');
        location.reload();
    });

    function collision($div1, $div2) {
        var x1 = $div1.offset().left;
        var y1 = $div1.offset().top;
        var h1 = $div1.outerHeight(true);
        var w1 = $div1.outerWidth(true);
        var b1 = y1 + h1;
        var r1 = x1 + w1;

        var x2 = $div2.offset().left;
        var y2 = $div2.offset().top;
        var h2 = $div2.outerHeight(true);
        var w2 = $div2.outerWidth(true);
        var b2 = y2 + h2;
        var r2 = x2 + w2;

        if (b1 < y2 || y1 > b2 || r1 < x2 || x1 > r2) return false;
        return true;
    }
});