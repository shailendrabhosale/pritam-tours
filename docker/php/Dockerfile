# Local and CI PHP for the enquiry API (DECISIONS P19): PHP 8.5 like Hostinger (P7) with the same extensions.
FROM php:8.5-cli
RUN apt-get update \
 && apt-get install -y --no-install-recommends libicu-dev unzip \
 && docker-php-ext-install pdo_mysql intl \
 && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app
