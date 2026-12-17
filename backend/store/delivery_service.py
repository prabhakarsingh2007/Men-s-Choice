import datetime
import zoneinfo
import re
from django.utils import timezone

def get_delivery_estimate(pincode=None, order_time=None):
    """
    Calculates expected delivery date range, business days, and time window
    based on customer's delivery PIN code and configured DeliveryRule entries.
    All calculations are normalized to Indian Standard Time (Asia/Kolkata).
    """
    from .models import DeliveryRule

    if order_time is None:
        order_time = timezone.now()

    # Convert to Indian Standard Time (Asia/Kolkata)
    try:
        ist = zoneinfo.ZoneInfo("Asia/Kolkata")
    except Exception:
        import pytz
        ist = pytz.timezone("Asia/Kolkata")

    order_time_ist = order_time.astimezone(ist)

    # Warehouse dispatch cutoff rule:
    # Orders placed after 16:00 (4:00 PM IST) begin dispatch next business day.
    dispatch_date = order_time_ist.date()
    if order_time_ist.hour >= 16:
        dispatch_date += datetime.timedelta(days=1)

    # Dispatches do not start on Sundays (weekday 6)
    while dispatch_date.weekday() == 6:
        dispatch_date += datetime.timedelta(days=1)

    clean_pincode = re.sub(r'\D', '', str(pincode or ''))[:6]
    matched_rule = None

    if clean_pincode:
        try:
            active_rules = list(DeliveryRule.objects.filter(is_active=True, is_default=False))
            for rule in active_rules:
                prefixes = [p.strip() for p in rule.pincode_prefix.split(',') if p.strip()]
                if any(clean_pincode.startswith(pfx) for pfx in prefixes):
                    matched_rule = rule
                    break
        except Exception:
            matched_rule = None

    if not matched_rule:
        try:
            matched_rule = DeliveryRule.objects.filter(is_active=True, is_default=True).first()
        except Exception:
            matched_rule = None

    if matched_rule:
        min_days = matched_rule.min_days
        max_days = matched_rule.max_days
        time_window = matched_rule.time_window
        rule_name = matched_rule.name
    else:
        # Honest fallback rules if no DB rules exist yet
        if clean_pincode.startswith('560'):
            min_days = 2
            max_days = 3
            time_window = '10:00 AM – 7:00 PM'
            rule_name = 'Bengaluru Local Express'
        elif clean_pincode.startswith(('56', '57', '58', '59', '50', '51', '52', '53', '60', '61', '62', '63', '64', '67', '68', '69')):
            min_days = 3
            max_days = 4
            time_window = '10:00 AM – 7:00 PM'
            rule_name = 'South Zone Priority'
        else:
            min_days = 3
            max_days = 5
            time_window = '10:00 AM – 7:00 PM'
            rule_name = 'Standard National Delivery'

    def add_business_days(start_date, days):
        curr = start_date
        added = 0
        while added < days:
            curr += datetime.timedelta(days=1)
            if curr.weekday() != 6:  # Skip Sunday
                added += 1
        return curr

    min_delivery_date = add_business_days(dispatch_date, min_days)
    max_delivery_date = add_business_days(dispatch_date, max_days)

    if min_delivery_date == max_delivery_date:
        expected_range = min_delivery_date.strftime("%d %b %Y")
    elif min_delivery_date.month == max_delivery_date.month and min_delivery_date.year == max_delivery_date.year:
        expected_range = f"{min_delivery_date.strftime('%d %b')} – {max_delivery_date.strftime('%d %b %Y')}"
    else:
        expected_range = f"{min_delivery_date.strftime('%d %b %Y')} – {max_delivery_date.strftime('%d %b %Y')}"

    return {
        'expected_delivery_date': max_delivery_date,
        'expected_delivery_range': expected_range,
        'delivery_estimate_text': f"Expected delivery: {min_days}–{max_days} business days",
        'delivery_time_window': time_window,
        'rule_name': rule_name,
        'min_days': min_days,
        'max_days': max_days,
        'estimated_days': max_days,
    }
