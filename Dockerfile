FROM php:8.3-fpm

RUN apt-get update && apt-get install -y \
    libpq-dev \
    libzip-dev \
    zip \
    unzip \
    git \
    curl \
    && docker-php-ext-install pdo pdo_pgsql \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /var/www/html/src/public \
    /var/www/html/src/api \
    /var/www/html/public/uploads \
    && chown -R www-data:www-data /var/www/html

WORKDIR /var/www/html/src

RUN echo '[global]' > /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'log_level = notice' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo '' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo '[www]' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'user = www-data' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'group = www-data' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'listen = 9000' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'pm = dynamic' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'pm.max_children = 20' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'pm.start_servers = 2' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'pm.min_spare_servers = 1' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'pm.max_spare_servers = 3' >> /usr/local/etc/php-fpm.d/zz-custom.conf && \
    echo 'catch_workers_output = yes' >> /usr/local/etc/php-fpm.d/zz-custom.conf

EXPOSE 9000

CMD ["php-fpm"]