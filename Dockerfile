FROM php:8.3-apache

RUN apt-get update && apt-get install -y \
    libpq-dev \
    && docker-php-ext-install pdo pdo_pgsql \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

RUN a2enmod rewrite

ENV APACHE_DOCUMENT_ROOT=/var/www/php/src/public
RUN sed -ri -e 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/000-default.conf
RUN sed -ri -e 's!/var/www/!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/apache2.conf

RUN echo '\
Alias /api /var/www/php/src/api\n\
<Directory /var/www/php/src/api>\n\
    AllowOverride None\n\
    Require all granted\n\
</Directory>\n\
<Directory /var/www/php/src/public>\n\
    AllowOverride All\n\
    Require all granted\n\
</Directory>' \
> /etc/apache2/conf-available/z-alias.conf \
 && a2enconf z-alias

RUN mkdir -p /var/www/php/src/public /var/www/php/src/api \
    && chown -R www-data:www-data /var/www/php

WORKDIR /var/www/php/src